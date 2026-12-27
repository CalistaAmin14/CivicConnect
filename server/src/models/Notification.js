import mongoose from 'mongoose';

// An in-app message for one user, e.g. "Work has started on your report".
const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  issue: { type: mongoose.Schema.Types.ObjectId, ref: 'Issue', required: true },
  message: { type: String, required: true },
  issueTitle: { type: String, required: true }, // a copy, so the list needs no extra lookups
  readAt: { type: Date, default: null },
  // Old notifications are deleted automatically after 90 days (a TTL index).
  createdAt: { type: Date, default: Date.now, expires: 90 * 24 * 60 * 60 },
});

// "My latest notifications" and "how many are unread"
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, readAt: 1 });

export const Notification = mongoose.model('Notification', notificationSchema);
