import mongoose from 'mongoose';
import { Notification } from '../models/Notification.js';
import { AppError } from '../utils/AppError.js';

const LIST_LIMIT = 20;

const toDTO = (n) => ({
  id: String(n._id),
  issueId: String(n.issue),
  issueTitle: n.issueTitle,
  message: n.message,
  read: Boolean(n.readAt),
  createdAt: n.createdAt,
});

// GET /api/notifications: the latest 20 and how many are unread
export async function listNotifications(req, res) {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(LIST_LIMIT).lean(),
    Notification.countDocuments({ user: req.user._id, readAt: null }),
  ]);
  res.json({ notifications: notifications.map(toDTO), unreadCount });
}

// POST /api/notifications/:id/read
export async function markRead(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) throw new AppError(404, 'Notification not found');
  // Matching on user too, so nobody can mark someone else's notifications.
  const result = await Notification.updateOne(
    { _id: req.params.id, user: req.user._id, readAt: null },
    { $set: { readAt: new Date() } },
  );
  if (result.matchedCount === 0 && !(await Notification.exists({ _id: req.params.id, user: req.user._id }))) {
    throw new AppError(404, 'Notification not found');
  }
  res.status(204).end();
}

// POST /api/notifications/read-all
export async function markAllRead(req, res) {
  await Notification.updateMany({ user: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
  res.status(204).end();
}
