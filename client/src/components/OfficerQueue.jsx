import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from './ui/Button.jsx';
import { SeverityChip } from './IssueBits.jsx';
import { useQueue } from '../hooks/useIssues.js';
import { categoryOf } from '../lib/issues.js';
import { timeAgo } from '../lib/format.js';

// The four piles an officer works through. Each is also a filter for the list below.
const PILES = [
  { status: 'assigned', label: 'New', empty: 'No new reports. New ones for your department show up here.' },
  { status: 'in_progress', label: 'Being fixed', empty: 'Nothing in progress. Open a new report and start work on it.' },
  { status: 'resolved', label: 'Fixed', empty: 'Nothing marked as fixed yet.' },
  { status: 'rejected', label: 'Closed', empty: 'No reports were closed without a fix.' },
];

const SORTS = [
  { value: 'oldest', label: 'Waiting longest' },
  { value: 'severity', label: 'Most serious' },
  { value: 'upvotes', label: 'Most people affected' },
  { value: 'newest', label: 'Newest' },
];

export default function OfficerQueue({ user }) {
  const [status, setStatus] = useState('assigned');
  const [sort, setSort] = useState('oldest');
  const [page, setPage] = useState(1);
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useQueue({ status, sort, page });
  const pile = PILES.find((p) => p.status === status);

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 md:py-16">
      <h1 className="text-4xl font-extrabold tracking-tight">{user.department.name}</h1>
      <p className="mt-2 text-ink-muted">
        Hello, {user.name.split(' ')[0]}. Open a report to update it: the person who reported it sees each change.
      </p>

      <fieldset className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <legend className="sr-only">Show reports that are</legend>
        {PILES.map((p) => (
          <label
            key={p.status}
            className="cursor-pointer rounded-lg bg-white px-4 py-3 ring-1 ring-ink/15 hover:ring-ink/30 has-checked:ring-2 has-checked:ring-sign has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sign"
          >
            <input
              type="radio"
              name="pile"
              value={p.status}
              checked={status === p.status}
              onChange={() => {
                setStatus(p.status);
                setPage(1);
              }}
              className="sr-only"
            />
            <span className="block text-3xl font-extrabold tabular-nums">{data?.counts[p.status] ?? '–'}</span>
            <span className="block font-semibold">{p.label}</span>
          </label>
        ))}
      </fieldset>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{pile.label}</h2>
        <label className="flex items-center gap-2 text-sm font-semibold">
          Sort by
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-md border border-ink/25 bg-white px-2 font-normal"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {isPending && (
        <p className="mt-6 text-ink-muted" role="status">
          Loading reports…
        </p>
      )}
      {isError && (
        <div className="mt-6 space-y-3" role="alert">
          <p className="font-medium text-alert">{error.message}</p>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      )}
      {data?.issues.length === 0 && (
        <p className="mt-6 rounded-xl border-2 border-dashed border-ink/20 px-6 py-8 text-ink-muted">{pile.empty}</p>
      )}

      {data?.issues.length > 0 && (
        <ul
          className={`mt-4 divide-y divide-ink/10 overflow-hidden rounded-xl bg-white ring-1 ring-ink/10 ${isPlaceholderData ? 'opacity-60' : ''}`}
        >
          {data.issues.map((issue) => (
            <li key={issue.id}>
              <QueueRow issue={issue} />
            </li>
          ))}
        </ul>
      )}

      {data?.totalPages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-between gap-4">
          <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="text-sm text-ink-muted">
            Page {data.page} of {data.totalPages}
          </span>
          <Button variant="secondary" size="sm" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}

function QueueRow({ issue }) {
  const n = issue.upvoteCount;
  return (
    <Link
      to={`/issues/${issue.id}`}
      className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 px-4 py-4 hover:bg-concrete/60 sm:grid-cols-[auto_1fr_auto] sm:px-5"
    >
      <img
        src={issue.thumbUrl}
        alt=""
        className="row-span-2 h-16 w-20 rounded-md bg-concrete-deep object-cover sm:row-span-1 sm:h-[4.5rem] sm:w-24"
      />
      <span className="min-w-0">
        <span className="block truncate font-bold">{issue.title}</span>
        <span className="block truncate text-sm text-ink-muted">
          {categoryOf(issue.category).short}
          {issue.address ? `, ${issue.address}` : ''}
        </span>
        <span className="block text-sm text-ink-muted">
          Reported {timeAgo(issue.createdAt)}
          {n > 0 && `, ${n} more ${n === 1 ? 'person' : 'people'} affected`}
        </span>
      </span>
      <span className="col-start-2 sm:col-start-3">
        <SeverityChip severity={issue.severity} />
      </span>
    </Link>
  );
}
