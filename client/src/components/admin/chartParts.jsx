import { Table2, ChartColumn } from 'lucide-react';

// Chart colours. Blue and green were checked to stay apart for colour-blind readers;
// "closed" is a quiet grey on purpose, and every chart also has a legend and a table view.
export const CHART_COLORS = {
  open: '#1d5ba6',
  fixed: '#2e7d4f',
  closed: '#a7afb6',
  reported: '#1d5ba6',
};

// A titled white card for a chart, with a button to switch between the chart and a table.
export function ChartCard({ title, description, showTable, onToggleTable, legend, children, className = '' }) {
  return (
    <section className={`rounded-xl bg-white p-5 ring-1 ring-ink/10 sm:p-6 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
        </div>
        <button
          type="button"
          onClick={onToggleTable}
          aria-pressed={showTable}
          className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold text-sign hover:bg-sign/8"
        >
          {showTable ? <ChartColumn className="size-4" aria-hidden="true" /> : <Table2 className="size-4" aria-hidden="true" />}
          {showTable ? 'Show chart' : 'Show table'}
        </button>
      </div>
      {!showTable && legend}
      <div className="mt-4">{children}</div>
    </section>
  );
}

// Legend: a mark in the series colour beside a label in the normal text colour.
// shape: 'box' for bars, 'line' for lines
export function Legend({ items, shape = 'box' }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={shape === 'line' ? 'h-0.5 w-4 rounded-full' : 'size-2.5 rounded-sm'}
            style={{ backgroundColor: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

// Inside tooltips: the value first and strong, the series name after it.
export function TooltipRow({ color, value, label }) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className="h-0.5 w-3 rounded-full" style={{ backgroundColor: color }} />
      <span className="font-bold tabular-nums">{value}</span>
      <span className="text-ink-muted">{label}</span>
    </div>
  );
}
