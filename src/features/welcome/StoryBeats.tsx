import { motion } from 'framer-motion';
import { ArrowRight, BrickWall, Fuel, KeyRound, Lock, Network, ScrollText, TowerControl, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GATE_INFO } from '../../domain/pipeline';
import type { GateId } from '../../domain/types';
import { useCanOpen } from '../../store/hooks';
import { Card } from '../../ui/Card';
import { DayBar } from './DayBar';
import { useCalm, useReveal } from './reveal';
import { BEATS, READBACK_FLOW, SAFETY, type SafetyPoint } from './welcomeData';

const GATES: GateId[] = ['H0', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6'];

function TodayStats() {
  const stats = [
    { value: '23 days', label: 'average age of an open request*' },
    { value: '9', label: 'hand-offs done by hand' },
    { value: '2', label: 'rework loops per request' },
    { value: '3 nights', label: 'where nothing moves' },
  ];
  return (
    <div className="mt-5 grid grid-cols-2 gap-2.5">
      {stats.map((s) => (
        <div key={s.label} className="rounded-xl border border-line bg-surface-2 px-3 py-2.5">
          <div className="font-display text-[24px] leading-none font-extrabold text-ink">{s.value}</div>
          <div className="mt-1 text-[12.5px] text-muted">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

function ReadbackChips() {
  const calm = useCalm();
  return (
    <div className="mt-5">
      <div className="mb-2 flex items-center gap-2 text-[12px] font-bold tracking-[0.08em] text-muted uppercase">
        <TowerControl size={14} className="text-fc" aria-hidden="true" /> Every hand-off, read back through Flight Control
      </div>
      <ol className="flex flex-wrap items-center gap-1.5">
        {READBACK_FLOW.map((m, i) => (
          <li key={m} className="flex items-center gap-1.5">
            <motion.span
              className="rounded-lg border border-line bg-surface px-2 py-1 font-mono text-[11.5px] font-bold text-ink"
              animate={calm ? undefined : { borderColor: ['var(--line)', 'var(--fc)', 'var(--line)'], boxShadow: ['0 0 0 0 transparent', '0 0 14px -2px var(--fc)', '0 0 0 0 transparent'] }}
              transition={calm ? undefined : { duration: 1.2, delay: i * 0.6, repeat: Infinity, repeatDelay: READBACK_FLOW.length * 0.6 - 1.2 }}
            >
              {m}
            </motion.span>
            {i < READBACK_FLOW.length - 1 && <ArrowRight size={12} className="text-faint" aria-hidden="true" />}
          </li>
        ))}
      </ol>
    </div>
  );
}

function GateRow() {
  return (
    <div className="mt-5">
      <div className="mb-2 flex items-center gap-2 text-[12px] font-bold tracking-[0.08em] text-muted uppercase">
        <UserRound size={14} className="text-person" aria-hidden="true" /> Seven human gates: people decide
      </div>
      <ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
        {GATES.map((g) => (
          <li key={g} className="rounded-xl border border-[color-mix(in_srgb,var(--person)_35%,transparent)] bg-[color-mix(in_srgb,var(--person)_8%,var(--surface))] px-2 py-2 text-center">
            <span className="mx-auto mb-1 block h-3 w-3 rotate-45 rounded-xs bg-person" aria-hidden="true" />
            <span className="block font-mono text-[12px] font-bold text-ink">{g}</span>
            <span className="block text-[10.5px] leading-tight text-muted">{GATE_INFO[g].label.split('· ')[1]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const SAFETY_ICON: Record<SafetyPoint['icon'], typeof BrickWall> = {
  walls: BrickWall,
  levels: KeyRound,
  budgets: Fuel,
  memory: Network,
  audit: ScrollText,
};

const SAFETY_COLOR: Record<SafetyPoint['icon'], string> = {
  walls: 'var(--wall)',
  levels: 'var(--l3)',
  budgets: 'var(--good)',
  memory: 'var(--memory)',
  audit: 'var(--fc)',
};

function SafetyGrid() {
  const canOpen = useCanOpen();
  return (
    <ul className="grid gap-2.5 sm:grid-cols-2">
      {SAFETY.map((p, i) => {
        const I = SAFETY_ICON[p.icon];
        return (
          <li key={p.id} className={i === SAFETY.length - 1 ? 'sm:col-span-2' : undefined}>
            <Link to={p.to} className="group flex h-full items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 transition-[border-color,transform] hover:-translate-y-0.5 hover:border-line-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${SAFETY_COLOR[p.icon]} 16%, transparent)`, color: SAFETY_COLOR[p.icon] }}>
                <I size={18} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-[14px] font-bold text-ink">
                  {p.title}
                  <ArrowRight size={13} className="opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                </span>
                <span className="mt-0.5 block text-[12.5px] text-muted">{p.body}</span>
                {!canOpen(p.to) && (
                  <span className="mt-1 flex items-center gap-1 text-[11.5px] font-semibold text-faint">
                    <Lock size={11} aria-hidden="true" /> Another seat’s screen
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Beat({ index }: { index: number }) {
  const beat = BEATS[index];
  const left = useReveal(0);
  const right = useReveal(0.12);
  const tones = ['var(--bad)', 'var(--accent)', 'var(--good)'];
  return (
    <div className="grid items-start gap-6 border-b border-line py-10 last:border-b-0 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-10 lg:py-14">
      <motion.div {...left}>
        <div className="flex items-center gap-3">
          <span className="font-display text-[44px] leading-none font-extrabold text-line-2">{index + 1}</span>
          <span className="rounded-full px-2.5 py-0.5 text-[12px] font-bold tracking-widest uppercase" style={{ color: 'var(--ink)', background: `color-mix(in srgb, ${tones[index]} 16%, transparent)` }}>
            {beat.eyebrow}
          </span>
        </div>
        <h2 className="mt-3 font-display text-[clamp(26px,3.2vw,40px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-ink">{beat.title}</h2>
        <p className="mt-3 max-w-[52ch] text-[15.5px] text-muted">{beat.body}</p>
      </motion.div>
      <motion.div {...right}>
        <Card className="p-5 sm:p-6">
          {beat.id === 'today' && (
            <>
              <DayBar mode="today" />
              <TodayStats />
            </>
          )}
          {beat.id === 'tomorrow' && (
            <>
              <DayBar mode="tomorrow" />
              <ReadbackChips />
              <GateRow />
            </>
          )}
          {beat.id === 'safely' && <SafetyGrid />}
        </Card>
      </motion.div>
    </div>
  );
}

export function StoryBeats() {
  return (
    <section aria-label="The story in three beats" className="mx-auto max-w-325">
      {BEATS.map((b, i) => (
        <Beat key={b.id} index={i} />
      ))}
    </section>
  );
}
