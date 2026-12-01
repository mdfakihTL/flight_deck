import { AnimatePresence, motion } from 'framer-motion';
import { KeyRound, Moon, ShieldCheck } from 'lucide-react';
import { LEVELS } from '../../domain/levels';
import { ROLES } from '../../domain/roles';
import type { LevelResult } from '../../domain/types';
import { levelVar } from '../../ui/colors';

/** The calculator's answer: the level, who must say yes (as keys) and why, in plain words. */
export function LevelVerdict({ result }: { result: LevelResult }) {
  const info = LEVELS[result.level];
  const color = levelVar(result.level);
  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-pop" aria-live="polite">
      <div className="relative flex items-center gap-4 p-5" style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${color} 22%, var(--surface)), var(--surface))` }}>
        <AnimatePresence mode="popLayout">
          <motion.div
            key={result.level}
            initial={{ scale: 0.6, opacity: 0, rotate: -8 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 18 }}
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl font-display text-[38px] font-extrabold text-white shadow-card"
            style={{ background: color }}
          >
            L{result.level}
          </motion.div>
        </AnimatePresence>
        <div className="min-w-0">
          <div className="font-display text-[24px] leading-tight font-extrabold text-ink">{info.name}</div>
          <p className="text-[13px] italic text-ink-2">“{info.shop}”</p>
          {result.factorLevel !== result.level && (
            <p className="mt-1 text-[12.5px] font-semibold text-ink-2">
              Factors alone: L{result.factorLevel} → final L{result.level}
            </p>
          )}
        </div>
      </div>
      <div className="space-y-4 p-5">
        <div>
          <div className="mb-1.5 text-[11.5px] font-bold uppercase tracking-widest text-faint">Who must say yes</div>
          {result.approvers.length === 0 ? (
            <div className="flex items-center gap-2 text-[13.5px] text-ink">
              <ShieldCheck size={16} className="text-good" /> {info.who}
            </div>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {result.approvers.map((group) => (
                <li key={group.join('-')} className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-2.5 py-1.5 text-[13px] font-semibold text-ink">
                  <KeyRound size={14} style={{ color }} />
                  {group.map((r) => ROLES[r].label).join(' or ')}
                </li>
              ))}
            </ul>
          )}
          {result.approvers.length > 1 && <p className="mt-1.5 text-[12.5px] text-muted">{result.approvers.length} keys: every one must turn before it runs.</p>}
        </div>
        <div className="flex items-start gap-2 text-[13px] text-ink-2">
          <Moon size={14} className="mt-0.5 shrink-0" /> At night: {result.atNight}
        </div>
        <div>
          <div className="mb-1.5 text-[11.5px] font-bold uppercase tracking-widest text-faint">Why</div>
          <ol className="list-decimal space-y-1 pl-5 text-[13px] text-ink-2">
            {result.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
