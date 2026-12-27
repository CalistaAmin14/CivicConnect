import { CircleHelp, Construction, Droplet, Lightbulb, Trash2, Waves } from 'lucide-react';

// How the API's values are shown to people. Keep in step with server/src/constants.js.

export const CATEGORIES = [
  { value: 'pothole', label: 'Pothole or damaged road', short: 'Pothole', icon: Construction },
  { value: 'garbage', label: 'Garbage or overflowing bin', short: 'Garbage', icon: Trash2 },
  { value: 'streetlight', label: 'Broken streetlight', short: 'Streetlight', icon: Lightbulb },
  { value: 'water_leak', label: 'Leaking water pipe', short: 'Water leak', icon: Droplet },
  { value: 'drainage', label: 'Blocked or overflowing drain', short: 'Drainage', icon: Waves },
  { value: 'other', label: 'Something else', short: 'Other problem', icon: CircleHelp },
];

export const categoryOf = (value) =>
  CATEGORIES.find((c) => c.value === value) ?? CATEGORIES[CATEGORIES.length - 1];

export const STATUSES = {
  submitted: { label: 'Waiting for review', className: 'bg-concrete-deep text-ink' },
  assigned: { label: 'Sent to department', className: 'bg-sign/10 text-sign' },
  in_progress: { label: 'Being fixed', className: 'bg-marking/40 text-asphalt' },
  resolved: { label: 'Fixed', className: 'bg-fixed/10 text-fixed' },
  rejected: { label: 'Closed', className: 'bg-alert/10 text-alert' },
};

export const SEVERITIES = [
  { value: 'low', label: 'Low', hint: 'An inconvenience' },
  { value: 'medium', label: 'Medium', hint: 'Needs fixing soon' },
  { value: 'high', label: 'High', hint: 'Dangerous to people or vehicles' },
];

export const severityOf = (value) => SEVERITIES.find((s) => s.value === value) ?? SEVERITIES[1];

const OPEN_STATUSES = ['submitted', 'assigned', 'in_progress'];
export const isOpen = (status) => OPEN_STATUSES.includes(status);

// What is still to come after each status, for the "pending" part of the timeline.
const STEPS_AHEAD = {
  submitted: ['Sent to the right department', 'Being fixed', 'Fixed'],
  assigned: ['Being fixed', 'Fixed'],
  in_progress: ['Fixed'],
  resolved: [],
  rejected: [],
};

// The report's timeline: everything that has happened, then the steps still ahead.
// state: done | current | closed | pending
export function buildTimeline(issue) {
  const history = issue.statusHistory;
  const happened = history.map((entry, i) => {
    const isLatest = i === history.length - 1;
    let state = 'done';
    if (isLatest && issue.status === 'rejected') state = 'closed';
    else if (isLatest && issue.status !== 'resolved') state = 'current';
    // note: what happened ("Work started"); comment: what the officer wrote, if anything
    return { label: entry.note || STATUSES[entry.status].label, comment: entry.comment, at: entry.at, state };
  });
  const ahead = STEPS_AHEAD[issue.status].map((label) => ({ label, at: null, state: 'pending' }));
  return [...happened, ...ahead];
}
