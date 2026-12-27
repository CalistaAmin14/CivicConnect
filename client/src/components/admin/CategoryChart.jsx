import { useState } from 'react';
import { CHART_COLORS, ChartCard, Legend, TooltipRow } from './chartParts.jsx';
import { categoryOf } from '../../lib/issues.js';

const SERIES = [
  { key: 'open', label: 'Open', color: CHART_COLORS.open },
  { key: 'resolved', label: 'Fixed', color: CHART_COLORS.fixed },
  { key: 'rejected', label: 'Closed without a fix', color: CHART_COLORS.closed },
];

const totalOf = (row) => row.open + row.resolved + row.rejected;

// One bar per type of problem, most reported first, split into open / fixed / closed.
export default function CategoryChart({ byCategory, className }) {
  const [showTable, setShowTable] = useState(false);
  const rows = [...byCategory].sort((a, b) => totalOf(b) - totalOf(a));
  const max = Math.max(...rows.map(totalOf), 1);

  return (
    <ChartCard
      className={className}
      title="Reports by type"
      description="Every report so far"
      showTable={showTable}
      onToggleTable={() => setShowTable((v) => !v)}
      legend={<Legend items={SERIES} />}
    >
      {showTable ? (
        <CategoryTable rows={rows} />
      ) : (
        <ul className="space-y-1">
          {rows.map((row) => (
            <CategoryBar key={row.category} row={row} max={max} />
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

function CategoryBar({ row, max }) {
  const [open, setOpen] = useState(false); // tooltip shown
  const total = totalOf(row);
  const name = categoryOf(row.category).short;
  const parts = SERIES.filter((s) => row[s.key] > 0);
  const summary = `${name}: ${SERIES.map((s) => `${row[s.key]} ${s.label.toLowerCase()}`).join(', ')}`;

  return (
    <li
      tabIndex={0}
      aria-label={summary}
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      className="relative grid grid-cols-[6.5rem_1fr] items-center gap-3 rounded-md px-1 py-1.5 hover:bg-concrete/60 focus-visible:outline-3 focus-visible:outline-sign"
    >
      <span className="truncate text-sm">{name}</span>
      <span className="flex items-center gap-2">
        {/* The bar: its length is the total, its parts are open / fixed / closed */}
        <span className="flex h-3.5 gap-0.5" style={{ width: `calc((100% - 2.5rem) * ${total / max})` }}>
          {parts.map((s, i) => (
            <span
              key={s.key}
              className={i === parts.length - 1 ? 'rounded-r' : ''}
              style={{ flexGrow: row[s.key], flexBasis: 0, backgroundColor: s.color }}
            />
          ))}
        </span>
        <span className="text-sm tabular-nums text-ink-muted">{total}</span>
      </span>

      {open && total > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[7.5rem] top-full z-10 mt-1 rounded-lg bg-white px-3 py-2 text-sm shadow-lg ring-1 ring-ink/10"
        >
          <p className="mb-1 font-semibold">{name}</p>
          {SERIES.map((s) => (
            <TooltipRow key={s.key} color={s.color} value={row[s.key]} label={s.label} />
          ))}
        </div>
      )}
    </li>
  );
}

function CategoryTable({ rows }) {
  return (
    <table className="w-full text-sm">
      <thead className="text-left">
        <tr className="border-b border-ink/15">
          <th scope="col" className="py-2 pr-3 font-semibold">Type</th>
          {SERIES.map((s) => (
            <th key={s.key} scope="col" className="py-2 pr-3 text-right font-semibold last:pr-0">
              {s.label === 'Closed without a fix' ? 'Closed' : s.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {rows.map((row) => (
          <tr key={row.category} className="border-b border-ink/10 last:border-0">
            <th scope="row" className="py-1.5 pr-3 text-left font-normal">{categoryOf(row.category).short}</th>
            {SERIES.map((s) => (
              <td key={s.key} className="py-1.5 pr-3 text-right last:pr-0">{row[s.key]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
