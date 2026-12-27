import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import authRoutes from './routes/auth.routes.js';
import issueRoutes from './routes/issue.routes.js';
import geoRoutes from './routes/geo.routes.js';
import officerRoutes from './routes/officer.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import adminRoutes from './routes/admin.routes.js';
import departmentRoutes from './routes/department.routes.js';
import { UPLOAD_ROOT } from './services/storage/local.js';
import { aiEnabled } from './services/ai.js';
import { emailEnabled } from './services/email.js';
import { notFound, errorHandler } from './middleware/error.js';

export const app = express();

app.set('trust proxy', 1); // behind Render/Vercel proxies in production (correct client IP for rate limiting)

app.use(helmet()); // security headers
app.use(cors({ origin: env.CLIENT_URL, credentials: true })); // allow the React app to send cookies
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
if (env.NODE_ENV === 'development') app.use(morgan('dev'));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    ai: aiEnabled ? 'on' : 'off',
    email: emailEnabled ? 'smtp' : 'terminal', // "terminal": emails are printed in the API's log
    time: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/geo', geoRoutes);
app.use('/api/officer', officerRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/departments', departmentRoutes);

// Photos saved by the local storage driver. A photo's name never changes once saved,
// so browsers may cache it for a long time.
if (env.STORAGE_DRIVER === 'local') {
  app.use(
    '/uploads',
    express.static(UPLOAD_ROOT, {
      immutable: true,
      maxAge: '30d',
      setHeaders: (res) => res.set('Cross-Origin-Resource-Policy', 'cross-origin'),
    }),
  );
}

app.use(notFound);
app.use(errorHandler);
