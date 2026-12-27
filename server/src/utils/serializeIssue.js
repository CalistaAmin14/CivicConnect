// What the API sends for an issue. Kept separate from the database shape so internal
// fields (storage paths, who changed what, the reporter's account, who upvoted) never
// leak out. Location goes out as { lat, lng }: GeoJSON's [lng, lat] order is easy to
// get backwards.
import { canChangeDepartment, nextStatuses } from '../services/workflow.js';

function departmentOf(issue) {
  const d = issue.department;
  return d?.name ? { id: String(d._id), name: d.name, code: d.code } : null;
}

const sameId = (a, b) => Boolean(a && b) && String(a._id ?? a) === String(b._id ?? b);

const photoDTO = (photo) =>
  photo && { url: photo.url, thumbUrl: photo.thumbUrl, width: photo.width, height: photo.height };

// Full detail: GET /api/issues/:id and the response to creating one
export function toIssueDTO(issue, viewer) {
  const [lng, lat] = issue.location.coordinates;
  return {
    id: String(issue._id),
    title: issue.title,
    description: issue.description,
    category: issue.category,
    severity: issue.severity,
    status: issue.status,
    address: issue.address,
    location: { lat, lng },
    photo: photoDTO(issue.photo),
    department: departmentOf(issue),
    statusHistory: issue.statusHistory.map(({ status, note, comment, at }) => ({
      status,
      note,
      comment: comment ?? '',
      at,
    })),
    resolution: issue.resolution
      ? { note: issue.resolution.note, photo: photoDTO(issue.resolution.photo), at: issue.resolution.at }
      : null,
    // The status changes this viewer may make (empty for citizens and visitors)
    nextStatuses: nextStatuses(issue, viewer),
    canChangeDepartment: canChangeDepartment(issue, viewer),
    // Admins also see why it's waiting for review and what the AI thought of the photo.
    ...(viewer?.role === 'admin' && { triage: triageDTO(issue) }),
    upvoteCount: issue.upvoteCount ?? 0,
    hasUpvoted: Boolean(viewer) && (issue.upvotes ?? []).some((id) => sameId(id, viewer)),
    isMine: sameId(issue.reporter, viewer),
    createdAt: issue.createdAt,
    updatedAt: issue.updatedAt,
  };
}

export function triageDTO(issue) {
  const ai = issue.ai?.category
    ? { category: issue.ai.category, confidence: issue.ai.confidence, isCivicIssue: issue.ai.isCivicIssue }
    : null;
  return { reason: issue.triageReason ?? '', ai };
}

// Short version for lists and map markers
export function toIssueSummary(issue) {
  const [lng, lat] = issue.location.coordinates;
  return {
    id: String(issue._id),
    title: issue.title,
    category: issue.category,
    severity: issue.severity,
    status: issue.status,
    address: issue.address,
    location: { lat, lng },
    thumbUrl: issue.photo?.thumbUrl ?? null,
    department: departmentOf(issue),
    upvoteCount: issue.upvoteCount ?? 0,
    createdAt: issue.createdAt,
  };
}
