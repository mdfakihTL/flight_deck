import { motion } from 'framer-motion';
import { useId, type ReactNode } from 'react';
import { cn } from './cn';

// ---------------------------------------------------------------- Toggle (switch)

export interface ToggleProps {
  checked: boolean;
  onChange: (on: boolean) => void;
  label: string;
  /** Show the label next to the switch (otherwise it is only for screen readers). */
  showLabel?: boolean;
  disabled?: boolean;
  tone?: 'accent' | 'good' | 'warn';
  size?: 'sm' | 'md';
}

export function Toggle({ checked, onChange, label, showLabel, disabled, tone = 'accent', size = 'md' }: ToggleProps) {
  const on = tone === 'good' ? 'var(--good)' : tone === 'warn' ? 'var(--warn)' : 'var(--accent)';
  const w = size === 'sm' ? 34 : 42;
  const h = size === 'sm' ? 20 : 24;
  return (
    <label className={cn('inline-flex select-none items-center gap-2', disabled ? 'opacity-50' : 'cursor-pointer')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="relative shrink-0 rounded-full transition-colors duration-200"
        style={{ width: w, height: h, background: checked ? on : 'var(--line-2)' }}
      >
        <motion.span
          className="absolute top-0.5 rounded-full bg-white shadow"
          style={{ width: h - 4, height: h - 4 }}
          animate={{ left: checked ? w - h + 2 : 2 }}
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        />
      </button>
      {showLabel && <span className="text-sm text-ink-2">{label}</span>}
    </label>
  );
}

// ---------------------------------------------------------------- Segmented control

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  title?: string;
}

export interface SegmentedProps<T extends string> {
  value: T;
  options: SegmentOption<T>[];
  onChange: (v: T) => void;
  label: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function Segmented<T extends string>({ value, options, onChange, label, size = 'md', className }: SegmentedProps<T>) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex rounded-xl border border-line bg-surface-2 p-1', className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative inline-flex items-center gap-1.5 rounded-lg font-semibold transition-colors',
              size === 'sm' ? 'h-7 px-2.5 text-[12.5px]' : 'h-8 px-3 text-[13px]',
              active ? 'text-ink' : 'text-muted hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-lg border border-line bg-surface shadow-card"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative inline-flex items-center gap-1.5">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- Tabs

export interface TabItem<T extends string> {
  id: T;
  label: ReactNode;
  count?: number;
}

export interface TabsProps<T extends string> {
  tabs: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: TabsProps<T>) {
  const id = useId();
  return (
    <div role="tablist" className={cn('flex gap-1 overflow-x-auto border-b border-line', className)}>
      {tabs.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cn('relative -mb-px inline-flex h-10 items-center gap-2 px-3 text-sm font-semibold whitespace-nowrap transition-colors', active ? 'text-ink' : 'text-muted hover:text-ink')}
          >
            {t.label}
            {t.count !== undefined && <span className="rounded-full bg-surface-3 px-1.5 text-[11px] text-ink-2">{t.count}</span>}
            {active && <motion.span layoutId={`tab-${id}`} className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent" />}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- Slider with label and value

export interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  label: string;
  format?: (v: number) => string;
  disabled?: boolean;
}

export function Slider({ value, min, max, step = 1, onChange, label, format, disabled }: SliderProps) {
  const id = useId();
  return (
    <div className={cn('w-full', disabled && 'opacity-55')}>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-semibold text-ink-2">
          {label}
        </label>
        <span className="font-mono text-[13px] text-ink">{format ? format(value) : value}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer"
      />
    </div>
  );
}

// ---------------------------------------------------------------- Field wrappers

export function Field({ label, hint, children, error }: { label: string; hint?: string; children: ReactNode; error?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-semibold text-ink-2">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[12.5px] text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-[12.5px] font-semibold text-bad-ink">{error}</span>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-xl border border-line-2 bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-accent focus:outline-none';
