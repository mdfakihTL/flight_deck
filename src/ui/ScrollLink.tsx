import type { ReactNode } from 'react';
import { cn } from './cn';

/**
 * Jump to an element on the same page. (A plain #anchor would change the route under HashRouter.)
 */
export function ScrollLink({ targetId, children, className }: { targetId: string; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      className={cn('text-left', className)}
      onClick={() => {
        const el = document.getElementById(targetId);
        if (!el) return;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        el.focus({ preventScroll: true });
      }}
    >
      {children}
    </button>
  );
}
