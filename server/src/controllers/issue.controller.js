import mongoose from 'mongoose';
import { Issue } from '../models/Issue.js';
import { Department } from '../models/Department.js';
import { AiAnalysis } from '../models/AiAnalysis.js';
import { env } from '../config/env.js';
import { CATEGORY_LABELS, DUPLICATE_RADIUS_M, OPEN_STATUSES } from '../constants.js';
import { processPhoto, toAnalysisImage } from '../services/images.js';
import { saveFile, removeFile } from '../services/storage/index.js';
import { reverseGeocode } from '../services/geocode.js';
import { aiEnabled, suggestFromPhoto } from '../services/ai.js';
import { isDepartmentStaff } from '../services/workflow.js';
import { AppError } from '../utils/AppError.js';
import { toIssueDTO, toIssueSummary } from '../utils/serializeIssue.js';
import { analyzeSchema, listIssuesQuery, nearbyQuery, pageQuery } from '../validators/issue.schemas.js';

const PAGE_SIZE = 12;
const MAP_LIMIT = 300;

const photoRequired = () => {
  const message = 'Add a photo of the problem';
  return new AppError(400, message, [{ field: 'photo', message }]);
};

// POST /api/issues/analyze: the AI looks at the photo and suggests what to fill in.
// Any failure here is a 503 the form treats as "no suggestion", never as a blocking error.
export async function analyzeIssuePhoto(req, res) {
  if (!aiEnabled) {
    throw new AppError(503, "Automatic suggestions aren't switched on, so choose the details yourself.");
  }
  if (!req.file) throw photoRequired();
  const { note } = analyzeSchema.parse(req.body ?? {});

  const image = await toAnalysisImage(req.file.buffer);

  let suggestion;
  try {
    suggestion = await suggestFromPhoto(image, { note });
  } catch (err) {
    console.warn(`AI suggestion failed: ${err.status ?? ''} ${err.message}`);
    throw new AppError(503, "Couldn't get a suggestion right now, so choose the details yourself.");
  }

  const analysis = await AiAnalysis.create({ user: req.user._id, model: env.GEMINI_MODEL, result: suggestion });
  res.json({ analysisId: analysis.id, suggestion });
}

// Decides whether a new report can go straight to a department, or needs an admin first.
// The citizen has the final say on the category; the AI only raises a flag when it was
// confident and disagrees, or when the photo doesn't look like a street problem at all.
function triageReasonFor(category, ai) {
  if (category === 'other') return 'Reported as "Other problem"';
  if (!ai) return '';
  if (ai.isCivicIssue === false) return 'The AI thinks the photo may not show a street problem';
  if (ai.category !== category && ai.category !== 'other' && ai.confidence >= env.AI_CONFIDENCE_THRESHOLD) {
    return `Reported as ${CATEGORY_LABELS[category]}, but the AI thinks the photo shows ${CATEGORY_LABELS[ai.category]}`;
  }
  return '';
}

// POST /api/issues: a citizen reports a problem (multipart form with a "photo" file)
export async function createIssue(req, res) {
  if (!req.file) throw photoRequired();
  const { title, description, category, severity, lat, lng, analysisId } = req.body;

  const photo = await processPhoto(req.file.buffer);

  const id = new mongoose.Types.ObjectId();
  const [full, thumb] = await Promise.all([
    saveFile(`issues/${id}.webp`, photo.full.buffer, 'image/webp'),
    saveFile(`issues/${id}-thumb.webp`, photo.thumb.buffer, 'image/webp'),
  ]);

  try {
    // The form shows the address before submitting. If that lookup failed, try once more.
    const address = req.body.address || (await reverseGeocode(lat, lng).catch(() => ''));

    // The AI's suggestion, if the form asked for one. Only this user's, and only for an hour.
    const analysis = analysisId
      ? await AiAnalysis.findOne({ _id: analysisId, user: req.user._id }).lean()
      : null;
    const ai = analysis?.result;

    let triageReason = triageReasonFor(category, ai);
    const department = triageReason
      ? null
      : await Department.findOne({ categories: category, isActive: true });
    if (!triageReason && !department) triageReason = `No department handles ${CATEGORY_LABELS[category].toLowerCase()} yet`;

    const now = new Date();
    const statusHistory = [{ status: 'submitted', note: 'Report received', by: req.user._id, at: now }];
    if (department) {
      statusHistory.push({ status: 'assigned', note: `Sent to ${department.name}`, at: now });
    }

    const issue = await Issue.create({
      _id: id,
      title,
      description,
      category,
      severity,
      address,
      location: { type: 'Point', coordinates: [lng, lat] },
      photo: {
        url: full.url,
        path: full.path,
        thumbUrl: thumb.url,
        thumbPath: thumb.path,
        width: photo.full.width,
        height: photo.full.height,
      },
      department: department?._id ?? null,
      status: department ? 'assigned' : 'submitted',
      statusHistory,
      triageReason,
      ...(ai && {
        ai: {
          isCivicIssue: ai.isCivicIssue,
          category: ai.category,
          severity: ai.severity,
          title: ai.title,
          confidence: ai.confidence,
          model: analysis.model,
          analyzedAt: analysis.createdAt,
        },
      }),
      reporter: req.user._id,
    });
    await issue.populate('department', 'name code');
    if (analysis) await AiAnalysis.deleteOne({ _id: analysis._id });

    res.status(201).json({ issue: toIssueDTO(issue, req.user) });
  } catch (err) {
    // Saving failed after the photos were stored: delete them so no orphans are left behind.
    await Promise.allSettled([removeFile(full.path), removeFile(thumb.path)]);
    throw err;
  }
}

// GET /api/issues/mine?page=1: the logged-in citizen's own reports, newest first
export async function listMyIssues(req, res) {
  const { page } = pageQuery.parse(req.query);
  const filter = { reporter: req.user._id };

  const [total, issues] = await Promise.all([
    Issue.countDocuments(filter),
    Issue.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .select('-upvotes -ai')
      .populate('department', 'name code')
      .lean(),
  ]);

  res.json({
    issues: issues.map(toIssueSummary),
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    total,
  });
}

// A report anyone may see: every report except rejected ones, which only their reporter
// and the staff who handle it see.
export async function findVisibleIssue(id, viewer) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new AppError(404, 'Report not found');
  const issue = await Issue.findById(id).populate('department', 'name code');
  const hidden =
    issue?.status === 'rejected' && !issue.reporter.equals(viewer?._id) && !isDepartmentStaff(issue, viewer);
  if (!issue || hidden) throw new AppError(404, 'Report not found');
  return issue;
}

// GET /api/issues/:id: anyone can view a report; its reporter also sees "You reported this"
export async function getIssue(req, res) {
  const issue = await findVisibleIssue(req.params.id, req.user);
  res.json({ issue: toIssueDTO(issue, req.user) });
}

// The map area as a GeoJSON polygon, for a $geoWithin query on the 2dsphere index.
function toPolygon({ minLng, minLat, maxLng, maxLat }) {
  return {
    type: 'Polygon',
    coordinates: [[[minLng, minLat], [maxLng, minLat], [maxLng, maxLat], [minLng, maxLat], [minLng, minLat]]],
  };
}

// GET /api/issues?bbox=minLng,minLat,maxLng,maxLat&status=open&category=pothole
// Public map: reports inside the visible area, newest first, at most 300.
export async function listIssues(req, res) {
  const { bbox, status, category } = listIssuesQuery.parse(req.query);

  const filter = {
    status: {
      open: { $in: OPEN_STATUSES },
      resolved: 'resolved',
      all: { $in: [...OPEN_STATUSES, 'resolved'] },
    }[status],
  };
  if (category) filter.category = category;

  // Zoomed out to a continent, a box stops being a sensible area to search
  // (and MongoDB rejects polygons larger than a hemisphere), so just show the newest.
  if (bbox && bbox.maxLng - bbox.minLng < 90 && bbox.maxLat - bbox.minLat < 60) {
    filter.location = { $geoWithin: { $geometry: toPolygon(bbox) } };
  }

  const issues = await Issue.find(filter)
    .sort({ createdAt: -1 })
    .limit(MAP_LIMIT + 1)
    .select('title category severity status address location photo.thumbUrl upvoteCount createdAt')
    .lean();

  res.json({
    issues: issues.slice(0, MAP_LIMIT).map(toIssueSummary),
    hasMore: issues.length > MAP_LIMIT,
  });
}

// GET /api/issues/nearby?lat&lng&category: open reports of the same type within 50 m,
// closest first, so the form can ask "is this the same problem?" before a duplicate is sent.
export async function listNearby(req, res) {
  const { lat, lng, category } = nearbyQuery.parse(req.query);

  const issues = await Issue.aggregate([
    {
      // $geoNear uses the 2dsphere index and adds the distance in metres.
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] },
        distanceField: 'distance',
        maxDistance: DUPLICATE_RADIUS_M,
        spherical: true,
        query: { category, status: { $in: OPEN_STATUSES } },
      },
    },
    { $limit: 5 },
    {
      $project: {
        title: 1, category: 1, severity: 1, status: 1, address: 1, location: 1,
        'photo.thumbUrl': 1, upvoteCount: 1, createdAt: 1, distance: 1, reporter: 1,
        hasUpvoted: { $in: [req.user._id, { $ifNull: ['$upvotes', []] }] },
      },
    },
  ]);

  res.json({
    issues: issues.map((issue) => ({
      ...toIssueSummary(issue),
      distance: Math.round(issue.distance),
      isMine: issue.reporter.equals(req.user._id),
      hasUpvoted: issue.hasUpvoted,
    })),
  });
}

// POST /api/issues/:id/upvote: "this affects me too". Safe to repeat: it counts once.
export async function addUpvote(req, res) {
  const issue = await findVisibleIssue(req.params.id, req.user);
  if (issue.reporter.equals(req.user._id)) {
    throw new AppError(400, 'You reported this, so you are already counted');
  }
  if (!OPEN_STATUSES.includes(issue.status)) {
    throw new AppError(400, 'This report is closed, so it no longer takes +1s');
  }

  // Only matches if this user hasn't upvoted yet, so two quick clicks can't count twice.
  const updated = await Issue.findOneAndUpdate(
    { _id: issue._id, upvotes: { $ne: req.user._id } },
    { $push: { upvotes: req.user._id }, $inc: { upvoteCount: 1 } },
    { returnDocument: 'after', projection: { upvoteCount: 1 } },
  );

  res.json({ upvoteCount: (updated ?? issue).upvoteCount, hasUpvoted: true });
}

// DELETE /api/issues/:id/upvote: take the +1 back. Also safe to repeat.
export async function removeUpvote(req, res) {
  const issue = await findVisibleIssue(req.params.id, req.user);

  const updated = await Issue.findOneAndUpdate(
    { _id: issue._id, upvotes: req.user._id },
    { $pull: { upvotes: req.user._id }, $inc: { upvoteCount: -1 } },
    { returnDocument: 'after', projection: { upvoteCount: 1 } },
  );

  res.json({ upvoteCount: (updated ?? issue).upvoteCount, hasUpvoted: false });
}
