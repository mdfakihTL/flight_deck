import { AnimatePresence, motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '../../../ui/cn';

/**
 * Split-flap style change: when `flipKey` changes, the old content folds away and the new
 * one folds in, like a departures board. No animation on first render.
 */
export function FlipBox({ flipKey, children, className }: { flipKey: string; children: ReactNode; className?: string }) {
  return (
    <span className={cn('relative inline-grid max-w-full grid-cols-[minmax(0,1fr)]', className)} style={{ perspective: 420 }}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={flipKey}
          className="col-start-1 row-start-1 flex min-w-0"
          initial={{ rotateX: -95, opacity: 0 }}
          animate={{ rotateX: 0, opacity: 1 }}
          exit={{ rotateX: 95, opacity: 0 }}
          transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformOrigin: '50% 50%', backfaceVisibility: 'hidden' }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
