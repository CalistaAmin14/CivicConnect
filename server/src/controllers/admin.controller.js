// The admin dashboard: the numbers, the lists that need attention, and the map of open reports.
import { Issue } from '../models/Issue.js';
import { Department } from '../models/Department.js';
import { ISSUE_CATEGORIES, OPEN_STATUSES, OVERDUE_DAYS } from '../constants.js';
import { toIssueSummary, triageDTO } from '../utils/serializeIssue.js';
import { adminIssuesQuery } from '../validators/admin.schemas.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const TREND_WEEKS = 12;
const PAGE_SIZE = 20;
const MAP_LIMIT = 2000;

const isOpen = { $in: ['$status', OPEN_STATUSES] };
const countIf = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });
// Milliseconds from the report being sent to it being fixed
const timeToFix = { $subtract: ['$resolution.at', '$createdAt'] };
const toHours = (ms) => (ms == null ? null : Math.round((ms / HOUR) * 10) / 10);

// GET /api/admin/stats: everything the overview shows, from one aggregation ($facet runs
// several pipelines over the same reports in a single trip to the database).
export async function getStats(_req, res) {
  const now = new Date();
  const overdueBefore = new Date(now - OVERDUE_DAYS * DAY);
  const trendStart = new Date(now - TREND_WEEKS * WEEK);
  const isOverdue = { $and: [isOpen, { $lt: ['$createdAt', overdueBefore] }] };
  // Which 7-day window a date falls in: 0 = the last 7 days, 1 = the 7 before that, ...
  const weeksAgo = (field) => ({ $floor: { $divide: [{ $subtract: [now, field] }, WEEK] } });

  const [[facets], departments] = await Promise.all([
    Issue.aggregate([
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                open: countIf(isOpen),
                waitingForReview: countIf({ $eq: ['$status', 'submitted'] }),
                overdue: countIf(isOverdue),
                resolved: countIf({ $eq: ['$status', 'resolved'] }),
                rejected: countIf({ $eq: ['$status', 'rejected'] }),
                fixedLast30Days: countIf({
                  $and: [{ $eq: ['$status', 'resolved'] }, { $gte: ['$resolution.at', new Date(now - 30 * DAY)] }],
                }),
                // $avg skips the nulls, so only fixed reports count
                avgFixMs: { $avg: { $cond: [{ $eq: ['$status', 'resolved'] }, timeToFix, null] } },
              },
            },
          ],
          byCategory: [
            {
              $group: {
                _id: '$category',
                open: countIf(isOpen),
                resolved: countIf({ $eq: ['$status', 'resolved'] }),
                rejected: countIf({ $eq: ['$status', 'rejected'] }),
              },
            },
          ],
          byDepartment: [
            {
              $group: {
                _id: '$department', // null = not sent to a department yet
                open: countIf(isOpen),
                overdue: countIf(isOverdue),
                resolved: countIf({ $eq: ['$status', 'resolved'] }),
                rejected: countIf({ $eq: ['$status', 'rejected'] }),
                avgFixMs: { $avg: { $cond: [{ $eq: ['$status', 'resolved'] }, timeToFix, null] } },
              },
            },
          ],
          reportedByWeek: [
            { $match: { createdAt: { $gt: trendStart } } },
            { $group: { _id: weeksAgo('$createdAt'), count: { $sum: 1 } } },
          ],
          fixedByWeek: [
            { $match: { status: 'resolved', 'resolution.at': { $gt: trendStart } } },
            { $group: { _id: weeksAgo('$resolution.at'), count: { $sum: 1 } } },
          ],
        },
      },
    ]),
    Department.find().sort('name').lean(),
  ]);

  const t = facets.totals[0] ?? {};
  const byId = (rows) => new Map(rows.map((r) => [String(r._id), r]));
  const categories = byId(facets.byCategory);
  const departmentRows = byId(facets.byDepartment);
  const reported = byId(facets.reportedByWeek);
  const fixed = byId(facets.fixedByWeek);

  const departmentStats = (row = {}) => ({
    open: row.open ?? 0,
    overdue: row.overdue ?? 0,
    resolved: row.resolved ?? 0,
    rejected: row.rejected ?? 0,
    avgFixHours: toHours(row.avgFixMs),
  });

  res.json({
    overdueDays: OVERDUE_DAYS,
    totals: {
      total: t.total ?? 0,
      open: t.open ?? 0,
      waitingForReview: t.waitingForReview ?? 0,
      overdue: t.overdue ?? 0,
      resolved: t.resolved ?? 0,
      rejected: t.rejected ?? 0,
      fixedLast30Days: t.fixedLast30Days ?? 0,
      avgFixHours: toHours(t.avgFixMs),
    },
    // Every category, in the usual order, even those with no reports
    byCategory: ISSUE_CATEGORIES.map((category) => {
      const row = categories.get(category) ?? {};
      return { category, open: row.open ?? 0, resolved: row.resolved ?? 0, rejected: row.rejected ?? 0 };
    }),
    // Every department, even those with no reports yet
    byDepartment: departments.map((d) => ({
      id: String(d._id),
      name: d.name,
      code: d.code,
      isActive: d.isActive,
      ...departmentStats(departmentRows.get(String(d._id))),
    })),
    // Reports with no department: waiting for review, or closed at review
    unassigned: departmentStats(departmentRows.get('null')),
    // Oldest week first. Each "week" is a 7-day window counted back from now.
    trend: Array.from({ length: TREND_WEEKS }, (_, i) => {
      const ago = TREND_WEEKS - 1 - i;
      return {
        start: new Date(now - (ago + 1) * WEEK),
        reported: reported.get(String(ago))?.count ?? 0,
        fixed: fixed.get(String(ago))?.count ?? 0,
      };
    }),
    generatedAt: now,
  });
}

// GET /api/admin/issues?list=triage|overdue&page=1
//   triage:  reports waiting for an admin to choose their department, oldest first
//   overdue: open reports older than 7 days, oldest first
export async function listAdminIssues(req, res) {
  const { list, page } = adminIssuesQuery.parse(req.query);
  const overdueBefore = new Date(Date.now() - OVERDUE_DAYS * DAY);
  const filters = {
    triage: { status: 'submitted' },
    overdue: { status: { $in: OPEN_STATUSES }, createdAt: { $lt: overdueBefore } },
  };

  const [issues, triageCount, overdueCount] = await Promise.all([
    Issue.find(filters[list])
      .sort({ createdAt: 1, _id: 1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .select('-upvotes -statusHistory')
      .populate('department', 'name code')
      .lean(),
    Issue.countDocuments(filters.triage),
    Issue.countDocuments(filters.overdue),
  ]);
  const total = list === 'triage' ? triageCount : overdueCount;

  res.json({
    issues: issues.map((issue) => ({
      ...toIssueSummary(issue),
      description: issue.description,
      ...(list === 'triage' && { triage: triageDTO(issue) }),
    })),
    counts: { triage: triageCount, overdue: overdueCount },
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  });
}

// GET /api/admin/map: every open report as a light point, for the clustered map.
// Oldest first, so if there are ever more than 2,000 the ones waiting longest are kept.
export async function getMapPoints(_req, res) {
  const overdueBefore = new Date(Date.now() - OVERDUE_DAYS * DAY);
  const issues = await Issue.find({ status: { $in: OPEN_STATUSES } })
    .sort({ createdAt: 1 })
    .limit(MAP_LIMIT + 1)
    .select('title category severity status location photo.thumbUrl createdAt')
    .lean();

  res.json({
    issues: issues.slice(0, MAP_LIMIT).map((issue) => {
      const [lng, lat] = issue.location.coordinates;
      return {
        id: String(issue._id),
        title: issue.title,
        category: issue.category,
        severity: issue.severity,
        status: issue.status,
        location: { lat, lng },
        thumbUrl: issue.photo?.thumbUrl ?? null,
        createdAt: issue.createdAt,
        overdue: issue.createdAt < overdueBefore,
      };
    }),
    hasMore: issues.length > MAP_LIMIT,
  });
}
