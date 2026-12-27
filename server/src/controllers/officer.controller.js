import { Issue } from '../models/Issue.js';
import { SEVERITIES } from '../constants.js';
import { toIssueSummary } from '../utils/serializeIssue.js';
import { queueQuery } from '../validators/issue.schemas.js';

const PAGE_SIZE = 20;

// Oldest first is the default: reports waiting longest get looked at first.
const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  severity: { severityRank: -1, createdAt: 1 },
  upvotes: { upvoteCount: -1, createdAt: 1 },
};

// GET /api/officer/queue: the reports of the officer's own department, one status at a time,
// plus how many reports each status has (for the tabs).
export async function listQueue(req, res) {
  const { status, sort, page } = queueQuery.parse(req.query);
  const department = req.user.department._id;

  const [issues, totals] = await Promise.all([
    Issue.aggregate([
      { $match: { department, status } },
      // Severity is stored as a word; sorting needs it as a number (low 0, medium 1, high 2).
      { $addFields: { severityRank: { $indexOfArray: [SEVERITIES, '$severity'] } } },
      { $sort: { ...SORTS[sort], _id: 1 } },
      { $skip: (page - 1) * PAGE_SIZE },
      { $limit: PAGE_SIZE },
      { $project: { upvotes: 0, ai: 0, statusHistory: 0 } },
    ]),
    Issue.aggregate([{ $match: { department } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const counts = { assigned: 0, in_progress: 0, resolved: 0, rejected: 0 };
  for (const { _id, count } of totals) if (_id in counts) counts[_id] = count;

  res.json({
    issues: issues.map(toIssueSummary),
    counts,
    page,
    totalPages: Math.max(1, Math.ceil(counts[status] / PAGE_SIZE)),
  });
}
