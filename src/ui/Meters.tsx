import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import { clamp } from '../domain/format';
import { cn } from './cn';

/** Count up to a number when it changes (respects reduced motion via CSS: instant). */
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('en-IN'), duration = 0.8 }: { value: number; format?: (n: number) => string; duration?: number }) {
  const mv = useMotionValue(value);
  const [text, setText] = useState(format(value));
  useEffect(() => {
    const controls = animate(mv, value, { duration, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [value, duration, mv]);
  useEffect(() => mv.on('change', (v) => setText(format(v))), [mv, format]);
  return <span className="tabular-nums">{text}</span>;
}

export interface ProgressBarProps {
  value: number; // 0–1
  color?: string;
  height?: number;
  className?: string;
  label?: string;
  striped?: boolean;
}

export function ProgressBar({ value, color = 'var(--accent)', height = 8, className, label, striped }: ProgressBarProps) {
  const pct = clamp(value, 0, 1) * 100;
  return (
    <div
      className={cn('relative w-full overflow-hidden rounded-full bg-surface-3', className)}
      style={{ height }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <motion.div
        className={cn('h-full rounded-full', striped && 'fd-shimmer')}
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ type: 'spring', stiffness: 120, damping: 22 }}
      />
    </div>
  );
}

export interface RingProps {
  value: number; // 0–1
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
  label?: string;
}

export function ProgressRing({ value, size = 56, stroke = 6, color = 'var(--accent)', track = 'var(--surface-3)', children, label }: RingProps) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = clamp(value, 0, 1);
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(v * 100)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ type: 'spring', stiffness: 90, damping: 20 }}
        />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  );
}

export interface GaugeProps {
  /** Share used, 0–1+ (fuel gauges show the remaining share). */
  used: number;
  size?: number;
  label?: string;
  sublabel?: string;
}

/** A fuel gauge: a 240° arc that drains as the budget is used; colour follows status thresholds. */
export function FuelGauge({ used, size = 132, label, sublabel }: GaugeProps) {
  const left = clamp(1 - used, 0, 1);
  const color = used >= 1 ? 'var(--bad)' : used >= 0.8 ? 'var(--serious)' : used >= 0.5 ? 'var(--warn)' : 'var(--good)';
  const stroke = 11;
  const r = (size - stroke) / 2;
  const sweep = 240;
  const arc = (Math.PI * 2 * r * sweep) / 360;
  const mv = useMotionValue(0);
  const offset = useTransform(mv, (v) => arc * (1 - v));
  useEffect(() => {
    const c = animate(mv, left, { duration: 1, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [left, mv]);
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size * 0.86 }} role="img" aria-label={`${Math.round(left * 100)}% of budget left`}>
      <svg width={size} height={size} className="absolute top-0" style={{ transform: 'rotate(150deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} strokeDasharray={`${arc} 9999`} strokeLinecap="round" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeDasharray={`${arc} 9999`} strokeLinecap="round" style={{ strokeDashoffset: offset }} />
      </svg>
      <div className="relative mt-3 text-center">
        <div className="font-display text-[26px] font-extrabold leading-none text-ink tabular-nums">{Math.round(left * 100)}%</div>
        {label && <div className="mt-1 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</div>}
        {sublabel && <div className="text-[12px] text-muted">{sublabel}</div>}
      </div>
    </div>
  );
}
