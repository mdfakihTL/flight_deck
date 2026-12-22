import { motion } from 'framer-motion';
import { Activity, MoveRight } from 'lucide-react';
import { useMemo } from 'react';
import { DEMO_DATA } from '../../config/demoData';
import { TechReveal } from '../../components/RoleHints';
import { kpis } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { Badge } from '../../ui/Badge';
import { ProgressBar } from '../../ui/Meters';
import { MEASURES, unmeasured, type Measure } from './scoreData';

function Tile({ m, value, progress, i }: { m: Measure; value: string; progress: number; i: number }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.04, duration: 0.4 }}
      className="flex flex-col rounded-2xl border border-line bg-surface p-4 shadow-card"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 text-[13.5px] font-bold text-ink">{m.label}</div>
        {m.live && (
          <Badge tone="accent" icon={<Activity size={11} />}>
            Live
          </Badge>
        )}
      </div>
      {/* The big "now" gets its own line; before → target wraps below it, so long words never break or spill. */}
      <div className="mt-3">
        <div className="text-[10.5px] font-bold tracking-[0.08em] text-faint uppercase">Now</div>
        <div className="font-display text-[24px] leading-tight font-extrabold text-ink">
          {value}
          {m.estimate && <span className="text-[13px] text-muted">*</span>}
        </div>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[13px]">
          <span className="text-[10.5px] font-bold tracking-[0.08em] text-faint uppercase">Before</span>
          <span className="font-semibold text-muted line-through decoration-1">{m.before}</span>
          <MoveRight size={13} className="self-center text-faint" aria-hidden="true" />
          <span className="text-[10.5px] font-bold tracking-[0.08em] text-faint uppercase">Target</span>
          <span className="font-bold text-good-ink">{m.target}</span>
        </div>
      </div>
      <ProgressBar className="mt-3" value={progress} height={6} color={progress >= 1 ? 'var(--good)' : 'var(--accent)'} label={`${m.label}: progress to target`} />
      <p className="mt-2 flex-1 text-[12.5px] text-muted">{m.how}</p>
      <TechReveal label="Source" className="mt-1">
        <p className="text-[12px] text-ink-2">{m.source}</p>
      </TechReveal>
    </motion.li>
  );
}

export function BeforeAfter() {
  const sim = useStore((s) => s.sim);
  const k = useMemo(() => kpis(sim), [sim]);
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15.5rem),1fr))] gap-3">
      {/* Demo data off: nothing has been measured yet, so only the real baselines and the targets show. */}
      {(DEMO_DATA ? MEASURES : MEASURES.map(unmeasured)).map((m, i) => (
        <Tile key={m.id} m={m} value={m.now(k)} progress={m.progress(k)} i={i} />
      ))}
    </ul>
  );
}
