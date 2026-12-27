import { useState } from 'react';
import { Link } from 'react-router';
import { TriangleAlert } from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import TrendChart from '../../components/admin/TrendChart.jsx';
import CategoryChart from '../../components/admin/CategoryChart.jsx';
import OpenReportsMap from '../../components/admin/OpenReportsMap.jsx';
import { useAdminIssues, useAdminMap, useAdminStats } from '../../hooks/useAdmin.js';
import { daysSince, formatDuration } from '../../lib/format.js';
import { categoryOf } from '../../lib/issues.js';

export default function AdminOverviewPage() {
  const { data: stats, isPending, isError, error, refetch } = useAdminStats();

  if (isPending) return <p className="text-ink-muted" role="status">Loading the numbers…</p>;
  if (isError) {
    return (
      <div className="space-y-3" role="alert">
        <p className="font-medium text-alert">{error.message}</p>
        <Button variant="secondary" size="sm" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <>
      <KeyNumbers totals={stats.totals} overdueDays={stats.overdueDays} />

      {/* grid-cols-1 (not just "grid"): a column that may shrink, so the map and charts can't
          push the page wider than a phone screen */}
      <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-10 lg:grid-cols-12">
        <MapSection className="lg:col-span-8" overdueDays={stats.overdueDays} />
        <OverdueList className="lg:col-span-4" overdueDays={stats.overdueDays} />
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <TrendChart trend={stats.trend} className="lg:col-span-7" />
        <CategoryChart byCategory={stats.byCategory} className="lg:col-span-5" />
      </div>

      <DepartmentTable departments={stats.byDepartment} unassigned={stats.unassigned} overdueDays={stats.overdueDays} />
    </>
  );
}

// The five numbers an admin checks first
function KeyNumbers({ totals, overdueDays }) {
  const avgFix = formatDuration(totals.avgFixHours);
  const tile = 'rounded-xl bg-white px-4 py-4 ring-1 sm:px-5';

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <div className={`${tile} ring-ink/10`}>
        <p className="text-4xl font-extrabold">{totals.open}</p>
        <p className="mt-1 font-semibold">Open reports</p>
      </div>

      <Link
        to="/admin/review"
        className={`${tile} ring-ink/10 hover:ring-sign`}
        aria-label={`${totals.waitingForReview} waiting for review. Open the review queue.`}
      >
        <p className="text-4xl font-extrabold">{totals.waitingForReview}</p>
        <p className="mt-1 font-semibold">Waiting for review</p>
        {totals.waitingForReview > 0 && <p className="mt-0.5 text-sm font-semibold text-sign">Review them</p>}
      </Link>

      <div className={`${tile} ${totals.overdue > 0 ? 'ring-alert/40' : 'ring-ink/10'}`}>
        <p className="text-4xl font-extrabold">{totals.overdue}</p>
        <p className="mt-1 flex items-start gap-1.5 font-semibold">
          {totals.overdue > 0 && <TriangleAlert className="mt-0.5 size-4 shrink-0 text-alert" aria-hidden="true" />}
          Open for more than {overdueDays} days
        </p>
      </div>

      <div className={`${tile} ring-ink/10`}>
        <p className="text-4xl font-extrabold">{totals.fixedLast30Days}</p>
        <p className="mt-1 font-semibold">Fixed in the last 30 days</p>
      </div>

      <div className={`${tile} col-span-2 ring-ink/10 sm:col-span-1`}>
        <p className={avgFix ? 'text-4xl font-extrabold' : 'pt-2 text-xl font-bold text-ink-muted'}>
          {avgFix ?? 'Nothing fixed yet'}
        </p>
        <p className="mt-1 font-semibold">Average time to fix</p>
      </div>
    </div>
  );
}

function MapSection({ className, overdueDays }) {
  const { data, isPending, isError } = useAdminMap();
  const overdue = data?.issues.filter((i) => i.overdue).length ?? 0;

  return (
    <section className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-xl font-bold">Open reports on the map</h2>
        {data && (
          <p className="text-sm text-ink-muted">
            {data.issues.length} open{overdue > 0 ? `, ${overdue} for more than ${overdueDays} days` : ''}
          </p>
        )}
      </div>
      <div className="mt-3">
        {isPending && (
          <div className="grid h-[26rem] place-items-center rounded-xl bg-concrete-deep text-ink-muted" role="status">
            Loading the map…
          </div>
        )}
        {isError && (
          <div className="grid h-[26rem] place-items-center rounded-xl bg-concrete-deep font-medium text-alert" role="alert">
            Couldn&apos;t load the map. Refresh the page to try again.
          </div>
        )}
        {data && <OpenReportsMap issues={data.issues} overdueDays={overdueDays} />}
        {data?.hasMore && <p className="mt-2 text-sm text-ink-muted">Showing the 2,000 oldest open reports.</p>}
      </div>
    </section>
  );
}

// Open reports older than a week, oldest first
function OverdueList({ className, overdueDays }) {
  const [page, setPage] = useState(1);
  const { data, isPending, isError, error, isPlaceholderData } = useAdminIssues('overdue', page);

  return (
    <section className={className}>
      <h2 className="text-xl font-bold">Overdue</h2>
      <div className="mt-3 flex h-[26rem] flex-col overflow-hidden rounded-xl bg-white ring-1 ring-ink/10">
        <p className="border-b border-ink/10 px-4 py-2.5 text-sm text-ink-muted">
          Open for more than {overdueDays} days, oldest first
        </p>
        {isPending && <p className="p-4 text-ink-muted" role="status">Loading…</p>}
        {isError && <p className="p-4 font-medium text-alert" role="alert">{error.message}</p>}
        {data?.issues.length === 0 && (
          <p className="p-4 text-ink-muted">Nothing overdue. Every open report is less than {overdueDays} days old.</p>
        )}
        {data?.issues.length > 0 && (
          <ul className={`flex-1 divide-y divide-ink/10 overflow-y-auto ${isPlaceholderData ? 'opacity-60' : ''}`}>
            {data.issues.map((issue) => (
              <li key={issue.id}>
                <Link to={`/issues/${issue.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-concrete/60">
                  <img src={issue.thumbUrl} alt="" className="h-11 w-14 shrink-0 rounded bg-concrete-deep object-cover" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{issue.title}</span>
                    <span className="block truncate text-sm text-ink-muted">
                      {issue.department?.name ?? 'Waiting for review'}, {categoryOf(issue.category).short.toLowerCase()}
                    </span>
                    <span className="block text-sm font-semibold text-alert">Open for {daysSince(issue.createdAt)} days</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {data?.totalPages > 1 && (
          <nav aria-label="Overdue pages" className="flex items-center justify-between gap-2 border-t border-ink/10 px-3 py-2">
            <Button variant="ghost" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="text-sm text-ink-muted">
              {data.page} of {data.totalPages}
            </span>
            <Button variant="ghost" size="sm" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </nav>
        )}
      </div>
    </section>
  );
}

// How each department is doing. A table: the columns are different measures, so they
// don't belong on one chart.
function DepartmentTable({ departments, unassigned, overdueDays }) {
  const hasUnassigned = unassigned.open + unassigned.resolved + unassigned.rejected > 0;
  const numberCell = 'px-4 py-3 text-right tabular-nums';

  const row = (key, name, d, extra) => (
    <tr key={key} className="border-b border-ink/10 last:border-0">
      <th scope="row" className="px-4 py-3 text-left font-semibold">
        {name}
        {extra}
      </th>
      <td className={numberCell}>{d.open}</td>
      <td className={numberCell}>
        {d.overdue > 0 ? (
          <span className="inline-flex items-center gap-1 font-semibold text-alert">
            <TriangleAlert className="size-3.5" aria-hidden="true" />
            {d.overdue}
          </span>
        ) : (
          0
        )}
      </td>
      <td className={numberCell}>{d.resolved}</td>
      <td className={numberCell}>{d.rejected}</td>
      <td className="px-4 py-3 text-right">
        {formatDuration(d.avgFixHours) ?? <span className="text-ink-muted">Nothing fixed yet</span>}
      </td>
    </tr>
  );

  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold">Departments</h2>
      <p className="mt-0.5 text-sm text-ink-muted">Every report so far, by the department that has it now</p>
      <div className="mt-3 overflow-x-auto rounded-xl bg-white ring-1 ring-ink/10">
        <table className="w-full min-w-[42rem] text-sm">
          <thead className="bg-concrete/50 text-left">
            <tr className="border-b border-ink/15">
              <th scope="col" className="px-4 py-2.5 font-semibold">Department</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Open</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Over {overdueDays} days</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Fixed</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Closed</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Average time to fix</th>
            </tr>
          </thead>
          <tbody>
            {departments.map((d) =>
              row(
                d.id,
                d.name,
                d,
                !d.isActive && (
                  <span className="ml-2 rounded bg-concrete-deep px-1.5 py-0.5 text-xs font-semibold text-ink-muted">
                    Switched off
                  </span>
                ),
              ),
            )}
            {hasUnassigned && row('none', <span className="font-normal text-ink-muted">No department yet</span>, unassigned)}
          </tbody>
        </table>
      </div>
    </section>
  );
}
