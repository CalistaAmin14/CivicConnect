import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  addUpvote,
  analyzeIssuePhoto,
  createIssue,
  getIssue,
  listIssues,
  listMyIssues,
  listNearby,
  removeUpvote,
} from '../controllers/issue.controller.js';
import { assignDepartment, updateIssueStatus } from '../controllers/status.controller.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { uploadPhoto } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';
import { createIssueSchema } from '../validators/issue.schemas.js';

const router = Router();

// Counted per account, not per IP, so a class on one Wi-Fi network doesn't share a limit.
const perUser = (limit, windowMinutes, message) =>
  rateLimit({ windowMs: windowMinutes * 60 * 1000, limit, keyGenerator: (req) => req.user.id, message: { message } });

const reportLimiter = perUser(20, 60, "You've sent 20 reports in the last hour. Please try again later.");
// Each analysis is a paid AI call, and free API keys have small daily quotas.
const analyzeLimiter = perUser(30, 60, 'Too many photo checks in the last hour. Fill in the details yourself.');

const citizen = [requireAuth, requireRole('citizen')];

router.get('/', listIssues);
router.get('/mine', ...citizen, listMyIssues);
router.get('/nearby', ...citizen, listNearby);
// requireAuth runs before the upload is read, so nobody can send large files without logging in
router.post('/analyze', ...citizen, analyzeLimiter, uploadPhoto, analyzeIssuePhoto);
router.post('/', ...citizen, reportLimiter, uploadPhoto, validateBody(createIssueSchema), createIssue);
router.get('/:id', optionalAuth, getIssue);
router.post('/:id/upvote', ...citizen, addUpvote);
router.delete('/:id/upvote', ...citizen, removeUpvote);
// Officers (their own department's reports) and admins. Multipart, for the optional "after" photo.
router.patch('/:id/status', requireAuth, requireRole('officer', 'admin'), uploadPhoto, updateIssueStatus);
// Admins: send it to a department, or move it to another one (JSON: departmentId, category?, comment?)
router.patch('/:id/department', requireAuth, requireRole('admin'), assignDepartment);

export default router;
