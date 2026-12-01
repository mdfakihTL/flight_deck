import { motion } from 'framer-motion';
import { STEPS } from '../domain/pipeline';
import type { RequestItem } from '../domain/types';
import { cn } from '../ui/cn';
import { laneVar } from '../ui/colors';

/**
 * The whole pipeline as a thin track: past steps filled, the current step pulsing,
 * human gates as diamonds (people decide), agent steps as rounded bars.
 */
export function StepTrack({ request, size = 'md', className }: { request: Pick<RequestItem, 'stepId' | 'status' | 'stepState'>; size?: 'sm' | 'md'; className?: string }) {
  const current = STEPS.findIndex((s) => s.id === request.stepId);
  const closed = request.status === 'closed' || request.status === 'not_taken';
  const h = size === 'sm' ? 6 : 8;
  return (
    <div className={cn('flex w-full items-center gap-0.75', className)} role="img" aria-label={`Step ${current + 1} of ${STEPS.length}: ${STEPS[current]?.label ?? ''}`}>
      {STEPS.map((s, i) => {
        const done = closed || i < current;
        const now = !closed && i === current;
        const color = laneVar(s.lane);
        if (s.kind === 'gate') {
          return (
            <span
              key={s.id}
              title={`${s.gate} · ${s.label}`}
              className={cn('relative shrink-0 rotate-45 rounded-xs border', now && 'animate-pulse-soft')}
              style={{
                width: h + 2,
                height: h + 2,
                borderColor: done || now ? 'var(--person)' : 'var(--line-2)',
                background: done ? 'var(--person)' : now ? 'color-mix(in srgb, var(--person) 35%, transparent)' : 'transparent',
              }}
            />
          );
        }
        return (
          <span key={s.id} title={s.label} className="relative h-full flex-1 overflow-hidden rounded-full bg-surface-3" style={{ height: h }}>
            {(done || now) && (
              <motion.span
                className="absolute inset-y-0 left-0 rounded-full"
                style={{ background: color }}
                initial={{ width: 0 }}
                animate={{ width: done ? '100%' : request.stepState === 'working' ? ['20%', '80%', '20%'] : '55%' }}
                transition={done ? { duration: 0.4 } : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
          </span>
        );
      })}
    </div>
  );
}
