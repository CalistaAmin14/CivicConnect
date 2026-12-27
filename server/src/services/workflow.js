// The rules for changing a report's status: who may make which change, when a written
// comment is needed, and what the citizen is told. Kept in one place so the API, the
// buttons the page shows and the notifications all agree.
import { CATEGORY_LABELS, OPEN_STATUSES } from '../constants.js';

// from → { to: who may do it }. "staff" means an officer of the report's department, or an
// admin. Anything not listed is refused, e.g. a fixed report can't go back to "submitted".
const TRANSITIONS = {
  submitted: { rejected: 'admin' }, // sending it to a department: see canChangeDepartment below
  assigned: { in_progress: 'staff', resolved: 'staff', rejected: 'staff' },
  in_progress: { resolved: 'staff', rejected: 'staff' },
  resolved: { in_progress: 'staff' }, // reopened: the fix didn't hold
  rejected: { assigned: 'admin', submitted: 'admin' }, // reopened by an admin
};

const sameId = (a, b) => Boolean(a && b) && String(a._id ?? a) === String(b._id ?? b);

const isReopening = (from) => !OPEN_STATUSES.includes(from);

export function isDepartmentStaff(issue, user) {
  if (user?.role === 'admin') return true;
  return user?.role === 'officer' && sameId(user.department, issue.department);
}

// The statuses this user may move this report to, e.g. ['in_progress', 'resolved', 'rejected'].
export function nextStatuses(issue, user) {
  if (!user || user.role === 'citizen') return [];
  const isAdmin = user.role === 'admin';
  const staff = isDepartmentStaff(issue, user);

  return Object.entries(TRANSITIONS[issue.status] ?? {})
    .filter(([, who]) => (who === 'admin' ? isAdmin : staff))
    .map(([to]) => to)
    .filter((to) => {
      // A closed report reopens to wherever it was: its department's queue, or admin review.
      if (issue.status !== 'rejected') return true;
      return to === (issue.department ? 'assigned' : 'submitted');
    });
}

// The citizen deserves a reason when a report is fixed, closed or reopened.
export function commentRequirement(from, to) {
  if (to === 'resolved') return 'Say what was done to fix it';
  if (to === 'rejected') return "Say why it's being closed without a fix";
  if (isReopening(from)) return "Say why it's being reopened";
  return null;
}

// The line in the report's timeline
export function timelineNote(from, to) {
  if (isReopening(from)) return 'Reopened';
  return { in_progress: 'Work started', resolved: 'Marked as fixed', rejected: 'Closed without a fix' }[to];
}

// What the reporter is told
export function reporterMessage(from, to) {
  if (isReopening(from)) return 'Your report was reopened';
  return {
    in_progress: 'Work has started on your report',
    resolved: 'Your report was marked as fixed',
    rejected: 'Your report was closed without a fix',
  }[to];
}

// What people who said "affects me too" are told (only when it's fixed)
export const UPVOTER_FIXED_MESSAGE = 'A problem you said affects you was marked as fixed';

// Departments. Only an admin sends a report to a department (a new report the system
// couldn't route) or moves it to another one, and only while it's still open. Either way it
// lands in that department's queue as new ("assigned"), since they haven't started on it.
export function canChangeDepartment(issue, user) {
  return user?.role === 'admin' && OPEN_STATUSES.includes(issue.status);
}

// The timeline line, e.g. "Sent to Roads & Infrastructure, as Pothole"
export function departmentNote(issue, department, newCategory) {
  const verb = issue.department ? 'Moved to' : 'Sent to';
  const type = newCategory ? `, as ${CATEGORY_LABELS[newCategory]}` : '';
  return `${verb} ${department.name}${type}`;
}

export function departmentMessage(issue, department) {
  return issue.department
    ? `Your report was moved to ${department.name}`
    : `Your report was sent to ${department.name}`;
}
