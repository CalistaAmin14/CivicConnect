import { Router } from 'express';
import { getMapPoints, getStats, listAdminIssues } from '../controllers/admin.controller.js';
import { createOfficer, listOfficers, resendInvite, updateOfficer } from '../controllers/staff.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireRole('admin')); // every route below is for admins only

router.get('/stats', getStats);
router.get('/issues', listAdminIssues);
router.get('/map', getMapPoints);

router.get('/officers', listOfficers);
router.post('/officers', createOfficer);
router.patch('/officers/:id', updateOfficer);
router.post('/officers/:id/invite', resendInvite);

export default router;
