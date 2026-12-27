// Single source of truth for the fixed values used across models, validation and routing.

export const ROLES = ['citizen', 'officer', 'admin'];

export const ISSUE_CATEGORIES = [
  'pothole',
  'garbage',
  'streetlight',
  'water_leak',
  'drainage',
  'other',
];

// submitted → assigned → in_progress → resolved   (or → rejected)
export const ISSUE_STATUSES = ['submitted', 'assigned', 'in_progress', 'resolved', 'rejected'];

export const SEVERITIES = ['low', 'medium', 'high'];

export const AUTH_COOKIE = 'cc_token';
export const TOKEN_TTL_DAYS = 7;

// Statuses that still need work. Rejected reports never appear on the public map.
export const OPEN_STATUSES = ['submitted', 'assigned', 'in_progress'];

export const MAX_PHOTO_MB = 10;

// Reports of the same type this close together are probably the same problem.
export const DUPLICATE_RADIUS_M = 50;

// An open report older than this is overdue on the admin dashboard.
export const OVERDUE_DAYS = 7;

// How categories are named in messages and timeline notes (the client has its own copy).
export const CATEGORY_LABELS = {
  pothole: 'Pothole',
  garbage: 'Garbage',
  streetlight: 'Streetlight',
  water_leak: 'Water leak',
  drainage: 'Drainage',
  other: 'Other problem',
};
