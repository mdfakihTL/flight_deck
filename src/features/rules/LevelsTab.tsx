import { motion } from 'framer-motion';
import type { MotionStyle } from 'framer-motion';
import { ArrowUp, Briefcase, Crown, Layers, Moon, Receipt, ShoppingCart, ToggleRight, UserCog, type LucideIcon } from 'lucide-react';
import { LEVELS, LEVEL_SLA_WORKING_HOURS } from '../../domain/levels';
import type { Level } from '../../domain/types';
import { levelVar } from '../../ui/colors';
import { Section } from '../../ui/Layout';

const ICONS: Record<Level, LucideIcon> = { 0: ShoppingCart, 1: Receipt, 2: UserCog, 3: Briefcase, 4: Crown };
const ORDER: Level[] = [0, 1, 2, 3, 4];

function Step({ level, i }: { level: Level; i: number }) {
  const info = LEVELS[level];
  const I = ICONS[level];
  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.07 }}
      className="relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card lg:mt-(--step)"
      style={{ '--step': `${(4 - i) * 14}px` } as MotionStyle}
    >
      <div className="h-1.5" style={{ background: levelVar(level) }} aria-hidden="true" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${levelVar(level)} 16%, transparent)`, color: levelVar(level) }}>
            <I size={19} />
          </span>
          <div>
            <div className="font-display text-[22px] leading-none font-extrabold text-ink">L{level}</div>
            <div className="text-[13px] font-bold text-ink-2">{info.name}</div>
          </div>
        </div>
        <p className="text-[12.5px] italic text-muted">“{info.shop}”</p>
        <div className="text-[13px] text-ink">
          <b>Who says yes:</b> {info.who}
        </div>
        <div className="flex items-start gap-1.5 text-[12.5px] text-ink-2">
          <Moon size={13} className="mt-0.5 shrink-0" /> At night: {info.atNight}
        </div>
        <div className="mt-auto rounded-xl bg-surface-2 px-2.5 py-2 text-[12px] text-muted">{info.examples}</div>
      </div>
    </motion.li>
  );
}

export function LevelsTab() {
  return (
    <div className="space-y-8">
      <Section title="The approval ladder" subtitle="Like a shop: the cashier rings up a sale, the manager approves a refund, only the owner closes the store. The system sets the level, never the agent asking.">
        <ol className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {ORDER.map((l, i) => (
            <Step key={l} level={l} i={i} />
          ))}
        </ol>
      </Section>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
          <div className="mb-2 flex items-center gap-2 font-display text-[16px] font-bold text-ink">
            <ArrowUp size={17} className="text-l3" /> Up, never down
          </div>
          <p className="text-[13px] text-muted">If nobody answers in time, the request moves up one level.</p>
          <ul className="mt-3 space-y-1.5 text-[13px] text-ink-2">
            <li>L2 waits {LEVEL_SLA_WORKING_HOURS[2]} working hours → then L3</li>
            <li>L3 waits 1 working day → then L4</li>
            <li>A request never moves down a level.</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
          <div className="mb-2 flex items-center gap-2 font-display text-[16px] font-bold text-ink">
            <Layers size={17} className="text-accent" /> No splitting
          </div>
          <p className="text-[13px] text-muted">An agent can’t dodge a level by splitting one big action into small ones: Flight Control scores the batch as a whole, highest factor of each kind and costs added up.</p>
          <p className="mt-2 text-[13px] text-muted">A command that isn’t in the catalogue is blocked and goes to L3.</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
          <div className="mb-2 flex items-center gap-2 font-display text-[16px] font-bold text-ink">
            <ToggleRight size={17} className="text-good" /> Switched on in advance
          </div>
          <p className="text-[13px] text-muted">A manager can switch some actions on for one project, like auto-rollback. Then an L3 rollback runs as L1 “do and tell”, and people are told at once with an Undo. L4 can never be switched on.</p>
        </div>
      </div>
    </div>
  );
}
