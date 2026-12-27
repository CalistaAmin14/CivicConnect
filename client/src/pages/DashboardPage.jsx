import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Button, ButtonLink } from '../components/ui/Button.jsx';
import { StatusBadge } from '../components/IssueBits.jsx';
import OfficerQueue from '../components/OfficerQueue.jsx';
import { useCurrentUser } from '../hooks/useAuth.js';
import { useMyIssues } from '../hooks/useIssues.js';
import { categoryOf } from '../lib/issues.js';
import { timeAgo } from '../lib/format.js';

export default function DashboardPage() {
  const { data: user } = useCurrentUser();
  if (user.role === 'citizen') return <MyReports user={user} />;
  if (user.role === 'officer') return <OfficerQueue user={user} />;
  return <Navigate to="/admin" replace />;
}

// Citizens: their own reports, newest first
function MyReports({ user }) {
  const [page, setPage] = useState(1);
  const { data, isPending, isError, error, refetch } = useMyIssues(page);
  const firstName = user.name.split(' ')[0];

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 md:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight">My reports</h1>
          <p className="mt-2 text-ink-muted">
            {data?.total > 0
              ? `Hello, ${firstName}. Open a report to see how it's going.`
              : `Hello, ${firstName}.`}
          </p>
        </div>
        {data?.total > 0 && <ButtonLink to="/report">Report a problem</ButtonLink>}
      </div>

      {isPending && (
        <p className="mt-10 text-ink-muted" role="status">
          Loading your reports…
        </p>
      )}

      {isError && (
        <div className="mt-10 space-y-3" role="alert">
          <p className="font-medium text-alert">{error.message}</p>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      )}

      {data?.total === 0 && (
        <section className="mt-10 rounded-xl border-2 border-dashed border-ink/20 px-6 py-10 md:px-8">
          <h2 className="text-xl font-bold">You haven&apos;t reported anything yet</h2>
          <p className="mt-2 max-w-lg text-ink-muted">
            Seen a pothole, an overflowing bin or a broken streetlight? Take a photo and send it to
            the people who fix it.
          </p>
          <ButtonLink to="/report" className="mt-6">
            Report a problem
          </ButtonLink>
        </section>
      )}

      {data?.total > 0 && (
        <>
          <ul className="mt-10 divide-y divide-ink/10 overflow-hidden rounded-xl bg-white ring-1 ring-ink/10">
            {data.issues.map((issue) => (
              <li key={issue.id}>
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
                      {issue.upvoteCount > 0 &&
                        `, ${issue.upvoteCount} more ${issue.upvoteCount === 1 ? 'person' : 'people'} affected`}
                    </span>
                  </span>
                  <StatusBadge status={issue.status} className="col-start-2 w-fit sm:col-start-3" />
                </Link>
              </li>
            ))}
          </ul>

          {data.totalPages > 1 && (
            <nav aria-label="Pages" className="mt-6 flex items-center justify-between gap-4">
              <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                Newer
              </Button>
              <span className="text-sm text-ink-muted">
                Page {data.page} of {data.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Older
              </Button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
