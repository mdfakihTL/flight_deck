import { motion } from 'framer-motion';
import { ArrowRight, Bot, ClipboardList, Fuel, History, Inbox, Lock, Network, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DEMO_DATA } from '../../config/demoData';
import { ERAS, MODES } from '../../domain/era';
import { useCanOpen, useEra } from '../../store/hooks';
import { LinkButton } from '../../ui/Button';
import { cn } from '../../ui/cn';
import { useReveal } from './reveal';
import { TOUR, type TourStop } from './welcomeData';

const TOUR_ICON: Record<TourStop['icon'], typeof Inbox> = {
  inbox: Inbox,
  case: ClipboardList,
  crew: Bot,
  fuel: Fuel,
  graph: Network,
};

export function EvolutionStrip() {
  const era = useEra();
  const reveal = useReveal();
  return (
    <section className="mx-auto max-w-325 py-12" aria-labelledby="evolution-title">
      <motion.div {...reveal} className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--memory)_22%,transparent),transparent_70%)]" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end gap-4">
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-bold tracking-[0.12em] text-accent uppercase">Evolution, not a big bang</div>
            <h2 id="evolution-title" className="mt-1 font-display text-[clamp(24px,2.8vw,34px)] leading-[1.08] font-extrabold tracking-[-0.02em] text-ink">
              Today it works with TDRF and JIRA. Tomorrow it is the only app.
            </h2>
          </div>
          <LinkButton to="/roadmap" variant="primary" icon={<History size={16} />}>
            {DEMO_DATA ? 'Open the time machine' : 'Open the roadmap'}
          </LinkButton>
        </div>
        <ol className="relative mt-7 grid gap-3 md:grid-cols-4">
          <span className="absolute top-5.5 right-[12%] left-[12%] hidden h-0.5 bg-[linear-gradient(90deg,var(--business),var(--accent),var(--memory),var(--platform))] opacity-60 md:block" aria-hidden="true" />
          {ERAS.map((e) => (
            <li key={e.id} className="relative text-center">
              <span className={cn('relative z-1 mx-auto flex h-11 w-11 items-center justify-center rounded-full border-2 bg-surface font-mono text-[13px] font-bold text-ink', e.id === era ? 'border-accent shadow-glow' : 'border-line-2')}>
                P{e.phase}
              </span>
              <div className="mt-2 text-[14px] font-bold text-ink">{e.label.split('· ')[1]}</div>
              <div className="text-[12px] text-muted">
                {e.when} · ≈{e.agentsTarget} agents
              </div>
              <div className="mt-1 inline-flex rounded-full bg-surface-3 px-2 py-0.5 text-[11.5px] font-semibold text-ink-2">{MODES[e.mode].label}</div>
            </li>
          ))}
        </ol>
      </motion.div>
    </section>
  );
}

export function TourRow() {
  const canOpen = useCanOpen();
  const reveal = useReveal();
  return (
    <section id="tour" className="mx-auto max-w-325 scroll-mt-24 py-12" aria-labelledby="tour-title">
      <motion.div {...reveal} className="mb-5">
        <div className="text-[12px] font-bold tracking-[0.12em] text-accent uppercase">The 60-second tour</div>
        <h2 id="tour-title" className="mt-1 font-display text-[clamp(24px,2.8vw,34px)] leading-[1.08] font-extrabold tracking-[-0.02em] text-ink">
          Five screens that tell the whole story.
        </h2>
      </motion.div>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {TOUR.map((t, i) => {
          const I = TOUR_ICON[t.icon];
          return (
            <li key={t.to}>
              <Link to={t.to} className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-4 shadow-card transition-[transform,border-color] hover:-translate-y-0.5 hover:border-accent">
                <span className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <I size={19} aria-hidden="true" />
                  </span>
                  <span className="font-display text-[26px] font-extrabold text-line-2">{i + 1}</span>
                </span>
                <span className="mt-3 text-[15px] font-bold text-ink">{t.title}</span>
                <span className="mt-1 flex-1 text-[12.5px] text-muted">{t.body}</span>
                {canOpen(t.to) ? (
                  <span className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-accent">
                    Open <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                  </span>
                ) : (
                  <span className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-muted">
                    <Lock size={12} aria-hidden="true" /> Another seat’s screen
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
      {DEMO_DATA && (
        <p className="mt-4 flex items-center gap-2 text-[13px] text-muted">
          <Trophy size={14} className="text-warn-ink" aria-hidden="true" />
          Every role has missions. Open the trophy in the top bar to play them; each one lands on a point the jury asked about.
        </p>
      )}
    </section>
  );
}
