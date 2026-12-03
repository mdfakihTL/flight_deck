import { ChevronDown, Layers } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useExpert } from '../store/hooks';
import { cn } from '../ui/cn';

/** The bar shown in Simple view where extra detail is folded away. */
export function FoldBar({ title, summary, open, onToggle, className }: { title: ReactNode; summary?: ReactNode; open: boolean; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={cn('flex w-full items-center gap-3 rounded-2xl border border-dashed border-line-2 bg-surface-2/70 px-4 py-3 text-left transition-colors hover:border-accent', className)}
    >
      <Layers size={16} className="shrink-0 text-muted" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-ink">{title}</span>
        {summary && <span className="block text-[12.5px] text-muted">{summary}</span>}
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-accent">
        {open ? 'Hide' : 'Show'}
        <ChevronDown size={14} className={cn('transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </span>
    </button>
  );
}

/**
 * Detail that most people don't need. Expert view: shown as it is.
 * Simple view: folded behind one plain line, open on a click.
 */
export function SimpleFold({ title, summary, children, className }: { title: ReactNode; summary?: ReactNode; children: ReactNode; className?: string }) {
  const expert = useExpert();
  const [open, setOpen] = useState(false);
  if (expert) return <>{children}</>;
  return (
    <div className={className}>
      <FoldBar title={title} summary={summary} open={open} onToggle={() => setOpen((v) => !v)} />
      {open && <div className="mt-4">{children}</div>}
    </div>
  );
}
