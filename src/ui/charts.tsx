import { motion } from 'framer-motion';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { cn } from './cn';

/**
 * Small chart kit (dataviz rules: one axis, thin marks, 2px lines, 4px rounded bar ends,
 * hover tooltips, text in text inks, legend only for 2+ series, identity never colour-alone).
 */

export function Sparkline({ values, width = 120, height = 32, color = 'var(--accent)', label }: { values: number[]; width?: number; height?: number; color?: string; label: string }) {
  const gid = useId();
  if (values.length < 2) return <svg width={width} height={height} aria-label={label} role="img" />;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - 4) + 2, height - 3 - ((v - min) / span) * (height - 6)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${pts[pts.length - 1][0]},${height} L${pts[0][0]},${height} Z`;
  const last = pts[pts.length - 1];
  return (
    <svg width={width} height={height} role="img" aria-label={label} className="overflow-visible">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={line} pathLength={1} className="fd-draw" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={3} fill={color} stroke="var(--surface)" strokeWidth={2} />
    </svg>
  );
}

export interface BarDatum {
  id: string;
  label: ReactNode;
  value: number;
  color?: string;
  hint?: string;
  /** Optional marker (eg a budget line) on the same scale. */
  marker?: number;
}

/** Horizontal bars, one series, direct value labels in text ink. */
export function BarList({ data, format = (v) => v.toLocaleString('en-IN'), max: maxIn, onSelect, selectedId }: { data: BarDatum[]; format?: (v: number) => string; max?: number; onSelect?: (id: string) => void; selectedId?: string }) {
  const max = maxIn ?? Math.max(1, ...data.map((d) => Math.max(d.value, d.marker ?? 0)));
  return (
    <ul className="space-y-2.5">
      {data.map((d) => {
        const pct = (d.value / max) * 100;
        const content = (
          <>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="truncate font-semibold text-ink-2">{d.label}</span>
              <span className="shrink-0 font-mono text-ink tabular-nums">{format(d.value)}</span>
            </div>
            <div className="relative h-2.5 rounded-full bg-surface-3">
              <motion.div className="h-full rounded-full" style={{ background: d.color ?? 'var(--accent)' }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ type: 'spring', stiffness: 110, damping: 20 }} />
              {d.marker !== undefined && <span className="absolute -top-0.75 h-4 w-0.5 rounded bg-ink" style={{ left: `calc(${(d.marker / max) * 100}% - 1px)` }} title={`Budget: ${format(d.marker)}`} />}
            </div>
            {d.hint && <div className="mt-1 text-[12px] text-muted">{d.hint}</div>}
          </>
        );
        return (
          <li key={d.id}>
            {onSelect ? (
              <button type="button" onClick={() => onSelect(d.id)} className={cn('w-full rounded-lg p-1.5 text-left transition-colors hover:bg-surface-2', selectedId === d.id && 'bg-surface-2 ring-1 ring-line-2')}>
                {content}
              </button>
            ) : (
              <div className="p-1.5">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export interface SeriesPoint {
  x: string; // label shown in the tooltip and axis
  y: number;
  /** Forecast points are drawn dashed. */
  forecast?: boolean;
}

export interface AreaChartProps {
  points: SeriesPoint[];
  height?: number;
  color?: string;
  /** A horizontal reference line (eg the monthly budget), labelled. */
  reference?: { value: number; label: string };
  format?: (v: number) => string;
  label: string;
}

/** One-series area/line with a crosshair tooltip, optional dashed forecast and a reference line. */
export function AreaChart({ points, height = 200, color = 'var(--accent)', reference, format = (v) => v.toLocaleString('en-IN'), label }: AreaChartProps) {
  const gid = useId();
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pad = { l: 44, r: 12, t: 12, b: 24 };
  const max = Math.max(1, ...points.map((p) => p.y), reference?.value ?? 0) * 1.08;
  const x = (i: number) => pad.l + (i / Math.max(1, points.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => H - pad.b - (v / max) * (H - pad.t - pad.b);
  const actual = points.filter((p) => !p.forecast);
  const firstForecast = points.findIndex((p) => p.forecast);
  const path = (from: number, to: number) =>
    points
      .slice(from, to)
      .map((p, i) => `${i ? 'L' : 'M'}${x(from + i).toFixed(1)},${y(p.y).toFixed(1)}`)
      .join(' ');
  const linePath = path(0, actual.length);
  const areaPath = actual.length > 1 ? `${linePath} L${x(actual.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z` : '';
  const forecastPath = firstForecast > 0 ? path(firstForecast - 1, points.length) : '';
  const ticks = useMemo(() => [0, 0.5, 1].map((t) => t * max), [max]);
  const xLabels = points.filter((_, i) => i === 0 || i === points.length - 1 || i % Math.ceil(points.length / 6) === 0);

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.25" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
              {format(t)}
            </text>
          </g>
        ))}
        {xLabels.map((p) => {
          const i = points.indexOf(p);
          return (
            <text key={`${p.x}-${i}`} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--muted)">
              {p.x}
            </text>
          );
        })}
        {reference && (
          <g>
            <line x1={pad.l} x2={W - pad.r} y1={y(reference.value)} y2={y(reference.value)} stroke="var(--ink-2)" strokeWidth={1.5} strokeDasharray="5 5" />
            <text x={W - pad.r} y={y(reference.value) - 6} textAnchor="end" fontSize="11" fontWeight="600" fill="var(--ink-2)">
              {reference.label}
            </text>
          </g>
        )}
        {areaPath && <path d={areaPath} fill={`url(#${gid})`} />}
        <path d={linePath} pathLength={1} className="fd-draw" fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {forecastPath && <path d={forecastPath} fill="none" stroke={color} strokeWidth={2} strokeDasharray="4 5" opacity={0.75} />}
        {points.map((_, i) => (
          <rect key={i} x={x(i) - (W - pad.l - pad.r) / points.length / 2} y={pad.t} width={(W - pad.l - pad.r) / points.length} height={H - pad.t - pad.b} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
        {hover !== null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--line-2)" strokeWidth={1} />
            <circle cx={x(hover)} cy={y(points[hover].y)} r={4.5} fill={color} stroke="var(--surface)" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] shadow-pop"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > points.length / 2 ? '-105%' : '5%'})` }}
        >
          <div className="font-semibold text-ink">{points[hover].x}</div>
          <div className="text-ink-2">
            {format(points[hover].y)}
            {points[hover].forecast ? ' · forecast' : ''}
          </div>
        </div>
      )}
    </div>
  );
}

/** A grid of cells on one sequential hue (light → dark), with hover titles. */
export function Heatmap({ rows, cols, values, color = 'var(--accent)', format = (v) => String(v), label }: { rows: string[]; cols: string[]; values: number[][]; color?: string; format?: (v: number) => string; label: string }) {
  const max = Math.max(1, ...values.flat());
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate" style={{ borderSpacing: 3 }} aria-label={label}>
        <thead>
          <tr>
            <th />
            {cols.map((c) => (
              <th key={c} className="px-1 pb-1 text-[12px] font-semibold text-muted">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={r}>
              <th className="pr-2 text-left text-[12.5px] font-semibold whitespace-nowrap text-ink-2">{r}</th>
              {cols.map((c, ci) => {
                const v = values[ri]?.[ci] ?? 0;
                const t = v / max;
                return (
                  <td key={c} title={`${r} · ${c}: ${format(v)}`} className="h-9 min-w-14 rounded-md text-center text-[12px] font-semibold" style={{ background: `color-mix(in srgb, ${color} ${Math.round(8 + t * 82)}%, var(--surface-2))`, color: t > 0.55 ? 'white' : 'var(--ink)' }}>
                    {format(v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
