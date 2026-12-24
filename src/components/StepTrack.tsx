import { motion } from 'framer-motion';
import { endedEarly, endedWhere } from '../domain/ended';
import { STEPS } from '../domain/pipeline';
import type { RequestItem } from '../domain/types';
import { cn } from '../ui/cn';
import { laneVar } from '../ui/colors';

/**
 * The whole pipeline as a thin track: past steps filled, the current step pulsing,
 * human gates as diamonds (people decide), agent steps as rounded bars. A request that ended early keeps the
 * place where it ended, marked and still.
 */
export function StepTrack({ request, size = 'md', className }: { request: Pick<RequestItem, 'stepId' | 'status' | 'stepState' | 'outcome'> & { stepStartedAt?: number }; size?: 'sm' | 'md'; className?: string }) {
  const ending = { ...request, stepStartedAt: request.stepStartedAt ?? 0 };
  const early = endedEarly(ending);
  const current = early?.index ?? STEPS.findIndex((s) => s.id === request.stepId);
  const label = STEPS[current]?.label;
  const landed = !early && request.status === 'closed';
  const h = size === 'sm' ? 6 : 8;
  return (
    <div className={cn('flex w-full items-center gap-0.75', className)} role="img" aria-label={`${endedWhere(ending) || `Step ${current + 1} of ${STEPS.length}`}${label ? `: ${label}` : ''}`}>
      {STEPS.map((s, i) => {
        const done = landed || i < current;
        const now = !landed && !early && i === current;
        const ended = early !== null && i === current;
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
                borderColor: ended ? 'var(--ink-2)' : done || now ? 'var(--person)' : 'var(--line-2)',
                background: ended ? 'var(--ink-2)' : done ? 'var(--person)' : now ? 'color-mix(in srgb, var(--person) 35%, transparent)' : 'transparent',
              }}
            />
          );
        }
        return (
          <span key={s.id} title={s.label} className="relative h-full flex-1 overflow-hidden rounded-full bg-surface-3" style={{ height: h }}>
            {ended && <span className="absolute inset-0 rounded-full" style={{ background: 'var(--ink-2)' }} />}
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
