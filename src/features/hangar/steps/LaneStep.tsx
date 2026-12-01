import { ArrowRightLeft, Check, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { WallNotice } from '../../../components/RoleHints';
import { LANE_ORDER, LANES } from '../../../domain/roles';
import type { Lane } from '../../../domain/types';
import { useEra } from '../../../store/hooks';
import { cn } from '../../../ui/cn';
import { laneVar } from '../../../ui/colors';
import { withLane } from '../crewRules';
import type { StepProps } from './types';

export function LaneStep({ draft, update, floor }: StepProps) {
  const era = useEra();
  const [dropped, setDropped] = useState<string[]>([]);
  const choose = (lane: Lane) => {
    const r = withLane(draft, lane, floor.subagents, era);
    setDropped(r.dropped);
    update(() => r.draft);
  };
  const info = LANES[draft.lane];
  return (
    <div className="space-y-4">
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {LANE_ORDER.map((lane) => {
          const l = LANES[lane];
          const active = draft.lane === lane;
          return (
            <button
              key={lane}
              type="button"
              onClick={() => choose(lane)}
              aria-pressed={active}
              className={cn('relative overflow-hidden rounded-2xl border p-3.5 text-left transition-colors', active ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-2')}
            >
              <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: laneVar(lane) }} aria-hidden="true" />
              <span className="flex items-center gap-2 pl-1">
                <span className="font-display text-[16px] font-bold text-ink">{l.label}</span>
                {active && <Check size={15} className="text-accent" />}
              </span>
              <span className="mt-0.5 block pl-1 text-[13px] text-ink-2">{l.plain}</span>
              <span className="mt-1 block pl-1 text-[12px] text-muted">People: {l.people}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.08em] text-good-ink">
            <Eye size={14} /> In the {info.label} lane it sees
          </div>
          <p className="text-[13.5px] text-ink">{info.sees}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.08em] text-bad-ink">
            <EyeOff size={14} /> It never
          </div>
          <p className="text-[13.5px] text-ink">{info.never}</p>
        </div>
      </div>

      <WallNotice reason="Only finished work crosses a wall, and only through Flight Control: a BRD, a mockup, a spec, a build, test evidence. Never conversation, prompts or hidden tests." />

      <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface px-3.5 py-3 text-[13px] text-ink-2">
        <ArrowRightLeft size={16} className="mt-0.5 shrink-0 text-accent" />
        Agents never message each other. Every hand-off goes through Flight Control and is read back before work starts.
      </div>

      {dropped.length > 0 && (
        <div role="status" className="rounded-2xl border border-[color-mix(in_srgb,var(--warn)_45%,transparent)] bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] px-3.5 py-2.5 text-[13px] text-ink">
          Removed from its crew because they can’t cross into the {info.label} lane: <b>{dropped.join(', ')}</b>.
        </div>
      )}
    </div>
  );
}
