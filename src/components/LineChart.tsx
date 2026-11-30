import { useId, useState } from 'react';
import { useI18n } from '../i18n/useI18n';
import { parseISODate } from '../logic/dates';
import type { Point } from '../logic/series';

export interface ChartSeries {
  label: string;
  /** CSS colour token, e.g. var(--chart-1). */
  color: string;
  points: Point[];
  mode: 'line' | 'dots';
}

/**
 * Small, dependency-free SVG line chart (works offline). One y-axis, thin
 * 2px lines, ≥8px markers, recessive grid, tap/hover shows the value, and a
 * table view for accessibility.
 */
export function LineChart({
  title,
  series,
  format,
  note,
}: {
  title: string;
  series: ChartSeries[];
  format: (v: number) => string;
  note?: string;
}) {
  const { t, date } = useI18n();
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const all = series.flatMap((s) => s.points);
  if (all.length === 0) return null;

  const W = 340;
  const H = 180;
  const pad = { l: 44, r: 12, t: 12, b: 26 };
  const dates = [...new Set(all.map((p) => p.date))].sort();
  const t0 = parseISODate(dates[0]).getTime();
  const t1 = parseISODate(dates[dates.length - 1]).getTime();
  const span = Math.max(1, t1 - t0);
  let lo = Math.min(...all.map((p) => p.value));
  let hi = Math.max(...all.map((p) => p.value));
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const margin = (hi - lo) * 0.12;
  lo -= margin;
  hi += margin;
  const x = (d: string) => (dates.length === 1 ? (W + pad.l - pad.r) / 2 : pad.l + ((parseISODate(d).getTime() - t0) / span) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const ticks = [lo + (hi - lo) * 0.15, (lo + hi) / 2, hi - (hi - lo) * 0.15];
  // Room for the longest axis label (about 7 px per character at 12 px).
  pad.l = Math.max(36, Math.max(...ticks.map((v) => format(v).length)) * 7 + 8);

  // Tap/hover: nearest date.
  const onPointer = (clientX: number, rect: DOMRect) => {
    const px = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    dates.forEach((d, i) => {
      if (Math.abs(x(d) - px) < Math.abs(x(dates[best]) - px)) best = i;
    });
    setActive(best);
  };
  const activeDate = active !== null ? dates[active] : null;
  const activeValues = activeDate
    ? series.map((s) => ({ s, p: s.points.find((p) => p.date === activeDate) })).filter((v) => v.p)
    : [];

  return (
    <figure className="chart card" aria-labelledby={`${id}-t`}>
      <figcaption id={`${id}-t`} className="chart-title">
        {title}
      </figcaption>
      {series.length > 1 && (
        <div className="chart-legend">
          {series.map((s) => (
            <span key={s.label} className="legend-item">
              <span className={`legend-mark legend-${s.mode}`} style={{ background: s.color }} aria-hidden="true" />
              {s.label}
            </span>
          ))}
        </div>
      )}
      <p className="chart-readout" aria-live="polite">
        {activeDate
          ? `${date(parseISODate(activeDate), 'dayMonth')}: ${activeValues.map((v) => (series.length > 1 ? `${v.s.label} ${format(v.p!.value)}` : format(v.p!.value))).join(' · ')}`
          : t('chart.tapHint')}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart-svg"
        role="img"
        aria-label={title}
        onPointerDown={(e) => onPointer(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerMove={(e) => e.buttons > 0 || e.pointerType === 'mouse' ? onPointer(e.clientX, e.currentTarget.getBoundingClientRect()) : undefined}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className="chart-grid" />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="chart-axis">
              {format(v)}
            </text>
          </g>
        ))}
        <text x={pad.l} y={H - 6} className="chart-axis">
          {date(parseISODate(dates[0]), 'dayMonth')}
        </text>
        {dates.length > 1 && (
          <text x={W - pad.r} y={H - 6} textAnchor="end" className="chart-axis">
            {date(parseISODate(dates[dates.length - 1]), 'dayMonth')}
          </text>
        )}
        {activeDate && <line x1={x(activeDate)} x2={x(activeDate)} y1={pad.t} y2={H - pad.b} className="chart-cross" />}
        {series.map((s) => {
          const pts = [...s.points].sort((a, b) => a.date.localeCompare(b.date));
          return (
            <g key={s.label}>
              {s.mode === 'line' && pts.length > 1 && (
                <polyline
                  points={pts.map((p) => `${x(p.date)},${y(p.value)}`).join(' ')}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              {pts.map((p) => (
                <circle
                  key={p.date}
                  cx={x(p.date)}
                  cy={y(p.value)}
                  r={p.date === activeDate ? 6 : s.mode === 'dots' ? 4 : pts.length > 20 ? 0 : 4}
                  fill={s.color}
                  className="chart-dot"
                />
              ))}
            </g>
          );
        })}
      </svg>
      {note && <p className="muted small">{note}</p>}
      <button type="button" className="link-btn" aria-expanded={table} onClick={() => setTable(!table)}>
        {table ? t('chart.hideTable') : t('chart.showTable')}
      </button>
      {table && (
        <table className="chart-table">
          <thead>
            <tr>
              <th>{t('backfill.date')}</th>
              {series.map((s) => (
                <th key={s.label}>{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...dates].reverse().map((d) => (
              <tr key={d}>
                <td>{date(parseISODate(d), 'dayMonth')}</td>
                {series.map((s) => {
                  const p = s.points.find((q) => q.date === d);
                  return <td key={s.label}>{p ? format(p.value) : '–'}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}
