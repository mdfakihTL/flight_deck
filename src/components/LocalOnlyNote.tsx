import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { DEMO_DATA } from '../config/demoData';

/** Demo data off: says plainly that a screen's changes are only kept in this browser, so nobody relies on them. */
export function LocalOnlyNote({ children }: { children: ReactNode }) {
  if (DEMO_DATA) return null;
  return (
    <p role="note" className="mb-6 flex items-start gap-2 rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-[13.5px] text-ink-2">
      <Info size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
