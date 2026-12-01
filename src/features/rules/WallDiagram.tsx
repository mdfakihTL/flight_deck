import { motion } from 'framer-motion';
import { BrickWall, TowerControl } from 'lucide-react';
import { LANES } from '../../domain/roles';
import type { Lane } from '../../domain/types';
import { laneVar } from '../../ui/colors';

const WALLED: Lane[] = ['business', 'build', 'test', 'uat'];
const HANDOFFS = ['BRD', 'Mockup', 'Spec', 'Build', 'Test evidence', 'Release'];

/**
 * Four lanes side by side with walls between them, and Flight Control underneath carrying
 * only finished work across: BRD → mockup → spec → build → test evidence → release.
 */
export function WallDiagram() {
  return (
    <div className="rounded-3xl border border-line bg-surface-2 p-4 fd-grid">
      <div className="grid grid-cols-4 gap-0">
        {WALLED.map((lane, i) => (
          <div key={lane} className="relative px-2">
            {i > 0 && (
              <div className="absolute inset-y-0 left-0 flex w-0 flex-col items-center justify-around" aria-hidden="true">
                <span className="absolute inset-y-0 border-l-2 border-dashed border-[color-mix(in_srgb,var(--wall)_60%,transparent)]" />
                <BrickWall size={14} className="relative z-10 rounded bg-surface-2 text-wall" />
                <BrickWall size={14} className="relative z-10 rounded bg-surface-2 text-wall" />
              </div>
            )}
            <div className="rounded-2xl border border-line bg-surface px-3 py-3 text-center shadow-card">
              <div className="mx-auto mb-1.5 h-1.5 w-10 rounded-full" style={{ background: laneVar(lane) }} aria-hidden="true" />
              <div className="font-display text-[15px] font-bold text-ink">{LANES[lane].label}</div>
              <div className="mt-0.5 hidden text-[11.5px] text-muted sm:block">{LANES[lane].plain}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="relative mt-4 overflow-hidden rounded-2xl border border-[color-mix(in_srgb,var(--fc)_45%,transparent)] bg-[color-mix(in_srgb,var(--fc)_9%,var(--surface))] px-3 py-3">
        <div className="mb-2 flex items-center gap-2 text-[12px] font-bold uppercase tracking-widest text-ink-2">
          <TowerControl size={14} className="text-fc" /> Flight Control carries finished work across, never conversation
        </div>
        <div className="relative flex flex-wrap items-center gap-1.5">
          {HANDOFFS.map((h, i) => (
            <span key={h} className="flex items-center gap-1.5">
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[12px] font-semibold text-ink">{h}</span>
              {i < HANDOFFS.length - 1 && <span className="text-faint">→</span>}
            </span>
          ))}
        </div>
        <motion.span
          className="pointer-events-none absolute bottom-1 h-1 w-16 rounded-full bg-fc opacity-70"
          animate={{ left: ['0%', '85%'] }}
          transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut', repeatType: 'reverse' }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
