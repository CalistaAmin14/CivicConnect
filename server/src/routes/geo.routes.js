import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { reverse } from '../controllers/geo.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const geoLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  keyGenerator: (req) => req.user.id,
  message: { message: 'Too many address lookups. Wait a minute and try again.' },
});

router.get('/reverse', requireAuth, geoLimiter, reverse);

export default router;
