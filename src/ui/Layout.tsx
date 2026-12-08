import { motion } from 'framer-motion';
import { Check, Copy } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { rupees, rupeesShort } from '../domain/format';
import { fmtDayTime, fmtRelative } from '../domain/time';
import { FoldBar } from '../components/SimpleFold';
import { useExpert, useNow } from '../store/hooks';
import { cn } from './cn';
import { CountUp } from './Meters';

export interface PageHeaderProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  /** One or two plain sentences: what this page is for. */
  lede?: ReactNode;
  actions?: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
  /** Show the title block. Off by default: pages open straight on their content; the title stays for screen readers. */
  showTitle?: boolean;
}

/** Puts a page's own buttons into the top header bar (the #page-actions slot in TopBar). */
export function TopActions({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById('page-actions')), []);
  return slot ? createPortal(children, slot) : null;
}

export function PageHeader({ eyebrow, title, lede, actions, icon, children, showTitle }: PageHeaderProps) {
  if (!showTitle && !children) {
    return (
      <>
        <h1 className="sr-only">{title}</h1>
        {actions && <TopActions>{actions}</TopActions>}
      </>
    );
  }
  return (
    <header className="mb-5">
      <div className="flex flex-wrap items-end gap-4">
        <div className={showTitle ? 'min-w-0 flex-1' : 'sr-only'}>
          {eyebrow && (
            <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted">
              {icon}
              {eyebrow}
            </div>
          )}
          <h1 className="font-display text-[clamp(22px,2.2vw,28px)] font-bold leading-tight tracking-[-0.01em] text-ink">{title}</h1>
          {lede && <p className="mt-1 max-w-[80ch] text-[13.5px] text-muted">{lede}</p>}
        </div>
        {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}

export interface SectionProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
  /** Extra detail: folded away in Simple view, shown as it is in Expert view. */
  detail?: boolean;
}

export function Section({ title, subtitle, actions, children, className, id, detail }: SectionProps) {
  const expert = useExpert();
  const [open, setOpen] = useState(false);
  if (detail && !expert) {
    return (
      <section id={id} className={cn('mb-8', className)}>
        <FoldBar title={<>More detail: {title}</>} summary={subtitle} open={open} onToggle={() => setOpen((v) => !v)} />
        {open && <div className="mt-3">{children}</div>}
      </section>
    );
  }
  return (
    <section id={id} className={cn('mb-8', className)}>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[17px] font-bold leading-tight text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: ReactNode; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-2 bg-surface-2 px-6 py-10 text-center">
      {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-3 text-muted">{icon}</div>}
      <div className="font-display text-lg font-bold text-ink">{title}</div>
      {body && <p className="mt-1 max-w-md text-sm text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex h-6 items-center rounded-md border border-line-2 bg-surface-2 px-1.5 font-mono text-[12px] text-ink-2">{children}</kbd>;
}

export function CodeBlock({ code, title, className, maxHeight = 360 }: { code: string; title?: string; className?: string; maxHeight?: number }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className={cn('overflow-hidden rounded-xl border border-line bg-surface-2', className)}>
      <div className="flex items-center gap-2 border-b border-line px-3 py-1.5">
        <span className="flex-1 truncate font-mono text-[12px] text-muted">{title ?? 'code'}</span>
        <button type="button" onClick={copy} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] text-muted hover:bg-surface-3 hover:text-ink" aria-label="Copy">
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-auto p-3 font-mono text-[12.5px] leading-relaxed whitespace-pre text-ink" style={{ maxHeight }}>
        {code}
      </pre>
    </div>
  );
}

export function Money({ value, short, className }: { value: number; short?: boolean; className?: string }) {
  return <span className={cn('tabular-nums', className)}>{short ? rupeesShort(value) : rupees(value)}</span>;
}

export function TimeAgo({ at, className }: { at: number; className?: string }) {
  const now = useNow();
  return (
    <time className={cn('whitespace-nowrap', className)} title={fmtDayTime(at)} dateTime={new Date(at).toISOString()}>
      {fmtRelative(at, now)}
    </time>
  );
}

export interface StatProps {
  label: ReactNode;
  value: number;
  format?: (n: number) => string;
  icon?: ReactNode;
  hint?: ReactNode;
  /** before → target line, eg "was 23 days · target ≤10". */
  compare?: ReactNode;
  tone?: string;
  className?: string;
  children?: ReactNode;
}

/** A stat tile: the hero number, a word for what it is, and where it came from. */
export function Stat({ label, value, format, icon, hint, compare, tone = 'var(--accent)', className, children }: StatProps) {
  return (
    <motion.div layout className={cn('relative overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-card', className)}>
      <div className="absolute inset-x-0 top-0 h-0.75" style={{ background: tone }} aria-hidden="true" />
      <div className="flex items-center gap-2 text-[12.5px] font-semibold text-muted">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1.5 font-display text-[30px] font-extrabold leading-none tracking-[-0.02em] text-ink">
        <CountUp value={value} format={format} />
      </div>
      {compare && <div className="mt-1.5 text-[12.5px] text-ink-2">{compare}</div>}
      {hint && <div className="mt-1 text-[12px] text-muted">{hint}</div>}
      {children}
    </motion.div>
  );
}

/** Hover/focus tooltip for short explanations. */
export function Tip({ text, children, side = 'top' }: { text: ReactNode; children: ReactNode; side?: 'top' | 'bottom' }) {
  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={cn(
          // Out of the layout until shown, so a tooltip near the edge never widens the page.
          'pointer-events-none absolute left-1/2 z-50 hidden w-max max-w-[min(16.25rem,calc(100vw-2rem))] -translate-x-1/2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink-2 shadow-pop group-hover/tip:block group-focus-within/tip:block',
          side === 'top' ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]',
        )}
      >
        {text}
      </span>
    </span>
  );
}
