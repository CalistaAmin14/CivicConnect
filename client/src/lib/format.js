// Dates in the reader's own locale, e.g. "20 Dec, 9:12 am"
const dateTime = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

export const formatDateTime = (date) => dateTime.format(new Date(date));

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

const UNITS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

// "3 days ago", "yesterday", "just now"
export function timeAgo(date) {
  const seconds = (new Date(date).getTime() - Date.now()) / 1000;
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return 'just now';
}

// "3 Nov"
const shortDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
export const formatShortDate = (date) => shortDate.format(new Date(date));

// Whole days since a date, e.g. how long a report has been open
export const daysSince = (date) => Math.floor((Date.now() - new Date(date).getTime()) / (24 * 3600 * 1000));

// A length of time given in hours: "Under an hour", "5 hours", "2.5 days", "12 days"
export function formatDuration(hours) {
  if (hours == null) return null;
  if (hours < 1) return 'Under an hour';
  if (hours < 48) {
    const h = Math.round(hours);
    return `${h} ${h === 1 ? 'hour' : 'hours'}`;
  }
  const days = hours / 24;
  return `${days < 10 ? days.toFixed(1).replace(/\.0$/, '') : Math.round(days)} days`;
}
