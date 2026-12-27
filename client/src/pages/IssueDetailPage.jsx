import { Link, useLocation, useParams } from 'react-router';
import { ChevronLeft, CircleCheck, MapPin, Users } from 'lucide-react';
import PageStatus from '../components/PageStatus.jsx';
import { CategoryChip, SeverityChip, StatusBadge, StatusTimeline } from '../components/IssueBits.jsx';
import IssueLocationMap from '../components/map/IssueLocationMap.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import UpvoteButton from '../components/UpvoteButton.jsx';
import StatusActions from '../components/StatusActions.jsx';
import { useIssue } from '../hooks/useIssues.js';
import { useCurrentUser } from '../hooks/useAuth.js';
import { buildTimeline, isOpen } from '../lib/issues.js';
import { formatDateTime, timeAgo } from '../lib/format.js';

export default function IssueDetailPage() {
  const { id } = useParams();
  const { state } = useLocation();
  const { data: issue, isPending, error } = useIssue(id);
  const { data: user } = useCurrentUser();

  if (isPending) return <PageStatus>Loading the report…</PageStatus>;

  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-20">
        <h1 className="text-3xl font-extrabold tracking-tight">
          {error.status === 404 ? 'Report not found' : "Couldn't load this report"}
        </h1>
        <p className="mt-2 max-w-xl text-ink-muted">
          {error.status === 404
            ? 'The link may be wrong, or the report was removed.'
            : error.message}
        </p>
        <ButtonLink to="/map" variant="secondary" className="mt-6">
          See reports on the map
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 md:py-14">
      <BackLink issue={issue} user={user} />

      {state?.justReported && <JustReported issue={issue} />}

      <div className="mt-6 grid gap-10 md:grid-cols-12">
        <div className="md:col-span-7">
          <img
            src={issue.photo.url}
            alt={`Photo of the problem: ${issue.title}`}
            width={issue.photo.width}
            height={issue.photo.height}
            className="h-auto max-h-[36rem] w-full rounded-2xl bg-concrete-deep object-cover ring-1 ring-ink/10"
          />
          {issue.description && (
            <section className="mt-8">
              <h2 className="text-lg font-bold">Details</h2>
              <p className="mt-1 max-w-[65ch] whitespace-pre-line">{issue.description}</p>
            </section>
          )}
          {issue.resolution && <AfterTheFix resolution={issue.resolution} />}
        </div>

        <div className="md:col-span-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={issue.status} />
            <CategoryChip category={issue.category} />
            <SeverityChip severity={issue.severity} />
          </div>

          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-balance">
            {issue.title}
          </h1>
          {issue.address && (
            <p className="mt-2 flex items-start gap-1.5 text-ink-muted">
              <MapPin className="mt-1 size-4 shrink-0" aria-hidden="true" />
              {issue.address}
            </p>
          )}
          <p className="mt-1 text-sm text-ink-muted">
            {issue.isMine ? 'You reported this' : 'Reported'}{' '}
            <time dateTime={issue.createdAt} title={formatDateTime(issue.createdAt)}>
              {timeAgo(issue.createdAt)}
            </time>
          </p>

          <AffectedPeople issue={issue} />
          <StatusActions issue={issue} />

          <section className="mt-8 rounded-xl bg-white p-5 ring-1 ring-ink/10 sm:p-6">
            <h2 className="text-lg font-bold">Progress</h2>
            <p className="mt-1 text-sm text-ink-muted">
              {issue.department
                ? `Handled by ${issue.department.name}`
                : 'Waiting for an admin to send it to the right department'}
            </p>
            <div className="mt-5">
              <StatusTimeline items={buildTimeline(issue)} />
            </div>
          </section>

          <section className="mt-8">
            <h2 className="sr-only">Location</h2>
            <IssueLocationMap location={issue.location} status={issue.status} />
          </section>
        </div>
      </div>
    </div>
  );
}

function JustReported({ issue }) {
  return (
    <div role="status" className="mt-6 flex items-start gap-3 rounded-xl bg-fixed/10 px-5 py-4">
      <CircleCheck className="mt-0.5 size-5 shrink-0 text-fixed" aria-hidden="true" />
      <div>
        <p className="font-bold text-fixed">Report sent</p>
        <p className="mt-0.5">
          {issue.department
            ? `It's now in the ${issue.department.name} queue. Each update will show up on this page.`
            : 'An admin will send it to the right department. Each update will show up on this page.'}
        </p>
      </div>
    </div>
  );
}

// How many other citizens said "this affects me too", and the button to join them.
function AffectedPeople({ issue }) {
  const location = useLocation();
  const { data: user } = useCurrentUser();
  const count = issue.upvoteCount;
  // Citizens add a +1 to open reports that aren't their own. Visitors are asked to log in.
  const canAdd = isOpen(issue.status) && !issue.isMine && (!user || user.role === 'citizen');

  let summary = null;
  if (issue.hasUpvoted) {
    const others = count - 1;
    summary =
      others === 0
        ? "You've said this affects you too."
        : `You and ${others} other ${others === 1 ? 'person have' : 'people have'} said this affects you too.`;
  } else if (count > 0) {
    summary = `${count === 1 ? '1 person has' : `${count} people have`} said this affects them too.`;
  } else if (issue.isMine) {
    summary = 'No one else has said this affects them yet.';
  }
  if (!summary && !canAdd) return null;

  return (
    <div className="mt-6 flex flex-wrap items-start gap-x-5 gap-y-3">
      {canAdd &&
        (user ? (
          <UpvoteButton issue={issue} />
        ) : (
          <ButtonLink to="/login" state={{ from: location }} variant="secondary">
            Log in to say it affects you
          </ButtonLink>
        ))}
      {summary && (
        <p className={`flex items-center gap-2 text-ink-muted ${canAdd ? 'min-h-11' : ''}`}>
          <Users className="size-5 shrink-0" aria-hidden="true" />
          {summary}
        </p>
      )}
    </div>
  );
}

function BackLink({ issue, user }) {
  let to = '/map';
  let label = 'Map';
  if (issue.isMine) [to, label] = ['/dashboard', 'My reports'];
  else if (user?.role === 'officer') [to, label] = ['/dashboard', 'Your queue'];
  else if (user?.role === 'admin') {
    [to, label] = issue.status === 'submitted' ? ['/admin/review', 'Review queue'] : ['/admin', 'Dashboard'];
  }
  return (
    <Link to={to} className="inline-flex items-center gap-1 rounded font-semibold text-sign hover:underline">
      <ChevronLeft className="size-4" aria-hidden="true" />
      {label}
    </Link>
  );
}

// The officer's note and the "after" photo, under the original photo.
function AfterTheFix({ resolution }) {
  return (
    <section className="mt-8 rounded-xl bg-fixed/10 p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-fixed">
        <CircleCheck className="size-5" aria-hidden="true" />
        After the fix
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        Marked as fixed{' '}
        <time dateTime={resolution.at} title={formatDateTime(resolution.at)}>
          {timeAgo(resolution.at)}
        </time>
      </p>
      <p className="mt-3 max-w-[65ch] whitespace-pre-line">{resolution.note}</p>
      {resolution.photo && (
        <img
          src={resolution.photo.url}
          alt="Photo of the same spot after the fix"
          width={resolution.photo.width}
          height={resolution.photo.height}
          className="mt-4 h-auto max-h-[28rem] w-full rounded-xl bg-concrete-deep object-cover"
        />
      )}
    </section>
  );
}
