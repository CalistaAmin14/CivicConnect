import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CircleCheck, Flag } from 'lucide-react';
import { Button, ButtonLink } from '../../components/ui/Button.jsx';
import AssignForm from '../../components/admin/AssignForm.jsx';
import { useAdminIssues } from '../../hooks/useAdmin.js';
import { categoryOf } from '../../lib/issues.js';
import { timeAgo } from '../../lib/format.js';

// Reports the system couldn't send to a department by itself: the citizen chose "other",
// the AI disagreed with the citizen, or no department handles that type. Oldest first.
export default function ReviewQueuePage() {
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null); // the report whose form is open
  const [message, setMessage] = useState('');
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useAdminIssues('triage', page);

  // Sending the last report on a page away leaves it empty: step back a page.
  useEffect(() => {
    if (data && data.issues.length === 0 && page > 1) setPage((p) => p - 1);
  }, [data, page]);

  return (
    <>
      <h2 className="text-2xl font-bold">Review queue</h2>
      <p className="mt-1 max-w-2xl text-ink-muted">
        Reports the system couldn&apos;t send to a department by itself, oldest first. Choose where each one goes, or
        open it to close it without a fix.
      </p>

      {message && (
        <p role="status" className="mt-5 flex items-start gap-2 font-medium text-fixed">
          <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {message}
        </p>
      )}

      {isPending && <p className="mt-8 text-ink-muted" role="status">Loading reports…</p>}
      {isError && (
        <div className="mt-8 space-y-3" role="alert">
          <p className="font-medium text-alert">{error.message}</p>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      )}
      {data?.issues.length === 0 && (
        <p className="mt-8 rounded-xl border-2 border-dashed border-ink/20 px-6 py-8 text-ink-muted">
          Nothing to review. Reports that need a decision show up here.
        </p>
      )}

      {data?.issues.length > 0 && (
        <ul className={`mt-6 space-y-4 ${isPlaceholderData ? 'opacity-60' : ''}`}>
          {data.issues.map((issue) => (
            <ReviewCard
              key={issue.id}
              issue={issue}
              isOpen={openId === issue.id}
              onOpen={() => {
                setOpenId(issue.id);
                setMessage('');
              }}
              onCancel={() => setOpenId(null)}
              onDone={(text) => {
                setOpenId(null);
                setMessage(text);
              }}
            />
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
    </>
  );
}

function ReviewCard({ issue, isOpen, onOpen, onCancel, onDone }) {
  const n = issue.upvoteCount;
  return (
    <li className={`rounded-xl bg-white p-4 sm:p-5 ${isOpen ? 'ring-2 ring-sign' : 'ring-1 ring-ink/10'}`}>
      <div className="flex flex-col gap-4 sm:flex-row">
        <img
          src={issue.thumbUrl}
          alt=""
          className="h-44 w-full shrink-0 rounded-lg bg-concrete-deep object-cover sm:h-32 sm:w-44"
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold leading-snug">
            <Link to={`/issues/${issue.id}`} className="hover:underline">
              {issue.title}
            </Link>
          </h3>
          <p className="mt-0.5 text-sm text-ink-muted">
            {categoryOf(issue.category).short}
            {issue.address ? `, ${issue.address}` : ''}
          </p>
          <p className="text-sm text-ink-muted">
            Reported {timeAgo(issue.createdAt)}
            {n > 0 && `, ${n} more ${n === 1 ? 'person' : 'people'} affected`}
          </p>
          {issue.description && <p className="mt-2 line-clamp-2 max-w-[65ch]">{issue.description}</p>}
          {issue.triage.reason && (
            <p className="mt-3 flex w-fit items-start gap-2 rounded-md bg-marking/25 px-3 py-2 text-sm">
              <Flag className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {issue.triage.reason}
            </p>
          )}
          {!isOpen && (
            <div className="mt-4 flex flex-wrap gap-3">
              <Button size="sm" onClick={onOpen}>
                Send to a department
              </Button>
              <ButtonLink size="sm" variant="secondary" to={`/issues/${issue.id}`}>
                Open report
              </ButtonLink>
            </div>
          )}
        </div>
      </div>
      {isOpen && <AssignForm issue={issue} onCancel={onCancel} onDone={onDone} />}
    </li>
  );
}
