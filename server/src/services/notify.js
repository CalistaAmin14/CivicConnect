// In-app notifications when a report's status changes.
import { Notification } from '../models/Notification.js';
import { UPVOTER_FIXED_MESSAGE, reporterMessage } from './workflow.js';

// One notification for the person who reported it, e.g. "Your report was sent to Roads".
export function notifyReporter(issue, message) {
  return Notification.create({ user: issue.reporter, issue: issue._id, issueTitle: issue.title, message });
}

export async function notifyStatusChange(issue, from, to) {
  const about = { issue: issue._id, issueTitle: issue.title };
  const notifications = [{ ...about, user: issue.reporter, message: reporterMessage(from, to) }];

  // Everyone who said "this affects me too" hears when it's fixed.
  if (to === 'resolved') {
    for (const user of issue.upvotes ?? []) {
      if (!user.equals(issue.reporter)) notifications.push({ ...about, user, message: UPVOTER_FIXED_MESSAGE });
    }
  }
  await Notification.insertMany(notifications);
}
