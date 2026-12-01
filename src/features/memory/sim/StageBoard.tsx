import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cn } from '../../../ui/cn';
import { KIND_COLOR, N, STAGES } from './kgSimData';

export interface StageBoardProps {
  activeId: string | null;
  selectedId: string | null;
  /** Nodes on the running path (others dim); null = no path running. */
  inPath: ReadonlySet<string> | null;
  visited: ReadonlySet<string>;
  failing: boolean;
  tokenColor: string;
  onPick: (id: string) => void;
}

/** The six stages of a graph update, as columns of blocks. A token travels between blocks. */
export function StageBoard({ activeId, selectedId, inPath, visited, failing, tokenColor, onPick }: StageBoardProps) {
  return (
    <div className="grid gap-3 md:grid-cols-3 2xl:grid-cols-6">
      {STAGES.map((stage, si) => {
        const stageActive = activeId !== null && stage.ids.includes(activeId);
        return (
          <section key={stage.title} aria-label={`Stage ${si + 1}: ${stage.title}`} className={cn('rounded-2xl border p-2.5 transition-colors', stageActive ? 'border-line-2 bg-surface' : 'border-line bg-surface-2')}>
            <div className="mb-2 flex items-baseline gap-2 px-1">
              <span className={cn('font-display text-[26px] leading-none font-extrabold', stageActive ? 'text-ink' : 'text-line-2')}>{si + 1}</span>
              <h4 className="font-display text-[14.5px] leading-tight font-bold text-ink">{stage.title}</h4>
            </div>
            <p className="mb-2 line-clamp-3 px-1 text-[12px] text-muted" title={stage.note}>
              {stage.note}
            </p>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-1">
              {stage.ids.map((id) => {
                const d = N[id];
                const active = activeId === id;
                const done = !active && visited.has(id);
                const dim = inPath !== null && !inPath.has(id);
                const sel = selectedId === id;
                const color = KIND_COLOR[d.k];
                const glow = active ? (failing ? 'var(--bad)' : tokenColor) : undefined;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onPick(id)}
                    aria-pressed={sel}
                    aria-current={active ? 'step' : undefined}
                    className={cn(
                      'relative flex flex-col gap-0.5 rounded-xl border border-l-4 bg-surface px-2.5 py-2 text-left transition-[opacity,box-shadow,border-color] duration-300',
                      sel ? 'border-line-2 shadow-card' : 'border-line',
                      dim && 'opacity-35',
                      active && failing && 'animate-pulse-soft',
                    )}
                    style={{ borderLeftColor: color, boxShadow: glow ? `0 0 0 2px ${glow}, 0 0 22px -4px ${glow}` : undefined }}
                  >
                    {active && (
                      <motion.span
                        layoutId="kg-sim-token"
                        className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full border-2 border-surface"
                        style={{ background: glow, boxShadow: `0 0 12px 2px ${glow}` }}
                        transition={{ type: 'spring', stiffness: 170, damping: 22 }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
                      <span className="truncate">{d.kl}</span>
                      {done && <Check size={12} className="ml-auto shrink-0 text-good" aria-label="done" />}
                    </span>
                    <span className="text-[13px] leading-snug font-bold text-ink">{d.name}</span>
                    <span className="hidden text-[11.5px] leading-snug text-muted sm:block">{d.short}</span>
                    {d.isNew && <span className="mt-0.5 self-start rounded-full border border-[color-mix(in_srgb,var(--accent)_45%,transparent)] px-1.5 text-[10.5px] font-semibold text-ink-2">New in this version</span>}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
