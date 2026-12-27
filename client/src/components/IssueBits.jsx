import StepDot from './StepDot.jsx';
import { STATUSES, categoryOf, severityOf } from '../lib/issues.js';
import { formatDateTime } from '../lib/format.js';

const chip = 'inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-sm font-semibold';

export function StatusBadge({ status, className = '' }) {
  const s = STATUSES[status] ?? STATUSES.submitted;
  return <span className={`${chip} ${s.className} ${className}`}>{s.label}</span>;
}

export function CategoryChip({ category }) {
  const { short, icon: Icon } = categoryOf(category);
  return (
    <span className={`${chip} bg-concrete`}>
      <Icon className="size-4 text-sign" strokeWidth={2} aria-hidden="true" />
      {short}
    </span>
  );
}

export function SeverityChip({ severity }) {
  const { label } = severityOf(severity);
  const tone = severity === 'high' ? 'bg-alert/10 text-alert' : 'bg-concrete';
  return <span className={`${chip} ${tone}`}>{label} severity</span>;
}

// Vertical list of what has happened to a report, with the steps still ahead greyed out.
export function StatusTimeline({ items }) {
  return (
    <ol className="relative space-y-4" aria-label="Report progress">
      <span aria-hidden="true" className="absolute bottom-2 left-[9.5px] top-2 w-px bg-ink/15" />
      {items.map((item, i) => (
        <li key={`${item.label}-${i}`} className="relative flex items-start gap-3">
          <span className="mt-0.5 flex shrink-0">
            <StepDot state={item.state} />
          </span>
          <span className="flex-1">
            <span className={item.state === 'pending' ? 'text-ink-muted' : 'font-semibold'}>
              {item.label}
              {item.state === 'current' && <span className="sr-only"> (current step)</span>}
            </span>
            {item.comment && (
              <span className="mt-1 block whitespace-pre-line border-l-2 border-ink/15 pl-3 text-ink-muted">
                {item.comment}
              </span>
            )}
          </span>
          {item.at && (
            <time dateTime={item.at} className="text-sm tabular-nums text-ink-muted">
              {formatDateTime(item.at)}
            </time>
          )}
        </li>
      ))}
    </ol>
  );
}
