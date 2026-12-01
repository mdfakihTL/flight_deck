import { motion } from 'framer-motion';
import { Activity, MoveRight } from 'lucide-react';
import { useMemo } from 'react';
import { TechReveal } from '../../components/RoleHints';
import { kpis } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { Badge } from '../../ui/Badge';
import { ProgressBar } from '../../ui/Meters';
import { MEASURES, type Measure } from './scoreData';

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
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr_auto_1fr] items-end gap-1.5">
        <div>
          <div className="text-[10.5px] font-bold tracking-[0.08em] text-faint uppercase">Before</div>
          <div className="text-[14px] font-semibold text-muted line-through decoration-1">{m.before}</div>
        </div>
        <MoveRight size={14} className="mb-1 text-faint" aria-hidden="true" />
        <div>
          <div className="text-[10.5px] font-bold tracking-[0.08em] text-faint uppercase">Now</div>
          <div className="font-display text-[22px] leading-none font-extrabold text-ink">
            {value}
            {m.estimate && <span className="text-[13px] text-muted">*</span>}
          </div>
        </div>
        <MoveRight size={14} className="mb-1 text-faint" aria-hidden="true" />
        <div>
          <div className="text-[10.5px] font-bold tracking-[0.08em] text-faint uppercase">Target</div>
          <div className="text-[14px] font-bold text-good-ink">{m.target}</div>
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
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
      {MEASURES.map((m, i) => (
        <Tile key={m.id} m={m} value={m.now(k)} progress={m.progress(k)} i={i} />
      ))}
    </ul>
  );
}
