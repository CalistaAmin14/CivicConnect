import { useState } from 'react';
import { CHART_COLORS, ChartCard, Legend, TooltipRow } from './chartParts.jsx';
import { useElementWidth } from '../../hooks/useElementWidth.js';
import { formatShortDate } from '../../lib/format.js';

// end: the short label at the end of each line, e.g. "7 new"
const SERIES = [
  { key: 'reported', label: 'New reports', end: 'new', color: CHART_COLORS.reported },
  { key: 'fixed', label: 'Fixed', end: 'fixed', color: CHART_COLORS.fixed },
];
const HEIGHT = 230;
const MARGIN = { top: 14, right: 64, bottom: 30, left: 34 };
const WEEK = 7 * 24 * 3600 * 1000;

// Whole-number ticks that end on a round number: 0 1 2 3 4, 0 2 4 6 8, 0 10 20 30...
function yTicks(maxValue) {
  const top = Math.max(maxValue, 4);
  const raw = top / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].find((m) => raw / magnitude <= m) * magnitude;
  const ticks = [];
  for (let v = 0; v <= Math.ceil(top / step) * step; v += step) ticks.push(v);
  return ticks;
}

// Each point is a 7-day window; it's labelled by the day it ends on.
const weekEnd = (week) => new Date(new Date(week.start).getTime() + WEEK);
const weekName = (trend, i) =>
  i === trend.length - 1 ? 'Last 7 days' : `7 days to ${formatShortDate(weekEnd(trend[i]))}`;

export default function TrendChart({ trend, className }) {
  const [showTable, setShowTable] = useState(false);
  const total = trend.reduce((sum, w) => sum + w.reported + w.fixed, 0);

  return (
    <ChartCard
      className={className}
      title="New reports and fixes"
      description="Each week, for the last 12 weeks"
      showTable={showTable}
      onToggleTable={() => setShowTable((v) => !v)}
      legend={<Legend items={SERIES} shape="line" />}
    >
      {showTable ? (
        <TrendTable trend={trend} />
      ) : total === 0 ? (
        <p className="py-10 text-center text-ink-muted">No reports in the last 12 weeks yet.</p>
      ) : (
        <LineChart trend={trend} />
      )}
    </ChartCard>
  );
}

function LineChart({ trend }) {
  const [ref, width] = useElementWidth();
  const [active, setActive] = useState(null); // index of the week under the pointer or keyboard
  const [usingKeyboard, setUsingKeyboard] = useState(false);

  const n = trend.length;
  const ticks = yTicks(Math.max(...trend.flatMap((w) => [w.reported, w.fixed])));
  const maxTick = ticks.at(-1);
  const plotWidth = Math.max(width - MARGIN.left - MARGIN.right, 10);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = (i) => MARGIN.left + (i * plotWidth) / (n - 1);
  const y = (v) => MARGIN.top + plotHeight - (v / maxTick) * plotHeight;

  // Fewer date labels when the chart is narrow, so they never overlap
  const spacing = plotWidth / (n - 1);
  const labelEvery = spacing >= 46 ? 1 : spacing >= 23 ? 2 : 3;

  // Names at the line ends, unless the two ends are too close to tell apart (the legend
  // and the tooltip cover it then).
  const ends = SERIES.map((s) => ({ ...s, y: y(trend[n - 1][s.key]), value: trend[n - 1][s.key] }));
  const showEndLabels = Math.abs(ends[0].y - ends[1].y) >= 16;

  function pointAt(clientX, svg) {
    const left = svg.getBoundingClientRect().left;
    return Math.min(n - 1, Math.max(0, Math.round((clientX - left - MARGIN.left) / spacing)));
  }

  function onKeyDown(e) {
    const moves = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n };
    if (!(e.key in moves)) return;
    e.preventDefault();
    setUsingKeyboard(true);
    setActive((i) => Math.min(n - 1, Math.max(0, (i ?? n - 1) + moves[e.key])));
  }

  const week = active === null ? null : trend[active];
  const tooltipOnLeft = active !== null && x(active) > width / 2;

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          tabIndex={0}
          role="group"
          aria-label="New reports and fixes per week. Use the left and right arrow keys to read each week."
          className="block touch-pan-y rounded-md focus-visible:outline-3 focus-visible:outline-sign"
          onPointerMove={(e) => {
            setUsingKeyboard(false);
            setActive(pointAt(e.clientX, e.currentTarget));
          }}
          onPointerLeave={() => !usingKeyboard && setActive(null)}
          onFocus={(e) => {
            // Only for keyboard focus: a mouse click also focuses the chart
            if (!e.currentTarget.matches(':focus-visible')) return;
            setUsingKeyboard(true);
            setActive((i) => i ?? n - 1);
          }}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          {/* Gridlines and the y-axis numbers */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={MARGIN.left} x2={MARGIN.left + plotWidth} y1={y(t)} y2={y(t)} stroke="#e3e6e1" strokeWidth="1" />
              <text x={MARGIN.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-muted text-xs tabular-nums">
                {t}
              </text>
            </g>
          ))}

          {/* Dates along the bottom */}
          {trend.map((w, i) =>
            (n - 1 - i) % labelEvery === 0 ? (
              <text key={i} x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-ink-muted text-xs">
                {formatShortDate(weekEnd(w))}
              </text>
            ) : null,
          )}

          {/* The crosshair */}
          {week && (
            <line x1={x(active)} x2={x(active)} y1={MARGIN.top} y2={MARGIN.top + plotHeight} stroke="#59616a" strokeWidth="1" />
          )}

          {SERIES.map((s) => (
            <path
              key={s.key}
              d={trend.map((w, i) => `${i ? 'L' : 'M'}${x(i)},${y(w[s.key])}`).join('')}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {/* Dots at the line ends, or at the week being read; a white ring keeps them apart */}
          {SERIES.map((s) => {
            const i = active ?? n - 1;
            return <circle key={s.key} cx={x(i)} cy={y(trend[i][s.key])} r="4.5" fill={s.color} stroke="#fff" strokeWidth="2" />;
          })}

          {showEndLabels &&
            ends.map((e) => (
              <text key={e.key} x={x(n - 1) + 10} y={e.y} dy="0.32em" className="fill-ink text-xs font-semibold">
                {e.value} {e.end}
              </text>
            ))}
        </svg>
      )}

      {week && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-lg bg-white px-3 py-2 text-sm shadow-lg ring-1 ring-ink/10"
          style={{
            left: x(active),
            transform: tooltipOnLeft ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)',
          }}
        >
          <p className="mb-1 font-semibold">{weekName(trend, active)}</p>
          {SERIES.map((s) => (
            <TooltipRow key={s.key} color={s.color} value={week[s.key]} label={s.label} />
          ))}
        </div>
      )}

      {/* What keyboard users hear as they move between weeks */}
      <p className="sr-only" aria-live="polite">
        {week && usingKeyboard ? `${weekName(trend, active)}: ${week.reported} new, ${week.fixed} fixed` : ''}
      </p>
    </div>
  );
}

function TrendTable({ trend }) {
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-white text-left">
          <tr className="border-b border-ink/15">
            <th scope="col" className="py-2 pr-4 font-semibold">Week</th>
            <th scope="col" className="py-2 pr-4 text-right font-semibold">New reports</th>
            <th scope="col" className="py-2 text-right font-semibold">Fixed</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {trend.map((w, i) => (
            <tr key={String(w.start)} className="border-b border-ink/10 last:border-0">
              <th scope="row" className="py-1.5 pr-4 text-left font-normal">{weekName(trend, i)}</th>
              <td className="py-1.5 pr-4 text-right">{w.reported}</td>
              <td className="py-1.5 text-right">{w.fixed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
