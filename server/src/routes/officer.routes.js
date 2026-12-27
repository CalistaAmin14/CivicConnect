import { Router } from 'express';
import { listQueue } from '../controllers/officer.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/queue', requireAuth, requireRole('officer'), listQueue);

export default router;
