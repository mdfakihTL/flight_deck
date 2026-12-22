import { motion } from 'framer-motion';
import { ArrowDown, Bot, Inbox, LayoutDashboard, Moon, PlayCircle, Sun } from 'lucide-react';
import { DEMO_DATA } from '../../config/demoData';
import { fmtDayTime, isOfficeHours } from '../../domain/time';
import { kpis } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { Button, LinkButton } from '../../ui/Button';
import { HarmonyMap } from '../crew/harmony/HarmonyMap';
import { useCalm, useMedia } from './reveal';

function scrollToId(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function LiveLine() {
  const now = useStore((s) => s.sim.now);
  const working = useStore((s) => kpis(s.sim).agentsWorking);
  const gates = useStore((s) => kpis(s.sim).atGates);
  const office = isOfficeHours(now);
  return (
    <div className="mt-6 flex flex-wrap items-center gap-2 text-[12.5px]" aria-live="off">
      <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1.5 font-semibold text-ink-2 shadow-card">
        <span className="relative flex h-2 w-2">
          <span className="absolute inset-0 animate-ping rounded-full bg-good opacity-60" />
          <span className="relative h-2 w-2 rounded-full bg-good" />
        </span>
        Live demo · {fmtDayTime(now)} IST
      </span>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-ink-2 shadow-card">
        <Bot size={13} className="text-accent" aria-hidden="true" />
        {working} agent {working === 1 ? 'step' : 'steps'} running
      </span>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-ink-2 shadow-card">
        <Inbox size={13} className="text-person" aria-hidden="true" />
        {gates} decisions waiting for people
      </span>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-ink-2 shadow-card">
        {office ? <Sun size={13} aria-hidden="true" /> : <Moon size={13} aria-hidden="true" />}
        {office ? 'Office hours: people and agents' : 'After hours: agents keep going'}
      </span>
    </div>
  );
}

/** Faint orbit rings behind the crew map, so the hero reads as one composition. */
function Orbits() {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
      {[0.95, 0.72, 0.48].map((s) => (
        <span key={s} className="absolute rounded-full border border-[color-mix(in_srgb,var(--fc)_22%,transparent)]" style={{ width: `${s * 100}%`, aspectRatio: '1 / 1', maxHeight: `${s * 100}%` }} />
      ))}
      <span className="absolute h-[70%] w-[70%] rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--fc)_16%,transparent),transparent_65%)]" />
    </div>
  );
}

export function WelcomeHero() {
  const calm = useCalm();
  const wide = useMedia('(min-width: 1024px)');
  const mapHeight = wide ? 560 : 360;
  const enter = (delay: number) => (calm ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] as const } });
  return (
    <section className="relative -mx-3 -mt-6 overflow-hidden border-b border-line sm:-mx-6" aria-labelledby="fd-hero-title">
      <div className="fd-grid absolute inset-0 opacity-60 mask-[radial-gradient(ellipse_at_70%_40%,black,transparent_75%)]" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-350 items-center gap-6 px-4 pt-10 pb-12 sm:px-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:pt-14 lg:pb-16">
        <div className="relative z-10">
          <motion.div {...enter(0)} className="mb-4 inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--accent)_40%,transparent)] bg-accent-soft px-3 py-1 text-[12px] font-bold tracking-[0.08em] text-ink uppercase">
            Delulu Solutions · TLE AIdeathon 2026{DEMO_DATA && ' · Blueprint demo'}
          </motion.div>
          <motion.h1 id="fd-hero-title" {...enter(0.05)} className="font-display text-[clamp(56px,9vw,116px)] leading-[0.9] font-extrabold tracking-[-0.045em]">
            <span className="bg-[linear-gradient(120deg,var(--ink)_35%,var(--accent)_75%,var(--memory))] bg-clip-text text-transparent">FlightDeck</span>
          </motion.h1>
          <motion.p {...enter(0.12)} className="mt-4 max-w-[22ch] font-display text-[clamp(24px,3.1vw,38px)] leading-[1.08] font-bold tracking-[-0.02em] text-ink">
            One deck where people decide and agents never sleep.
          </motion.p>
          <motion.p {...enter(0.2)} className="mt-4 max-w-[54ch] text-[16px] text-muted">
            The one app for TeamLease EdTech’s agentic software lifecycle. It works with TDRF and JIRA today, and replaces them tomorrow. Every request, every agent, every decision, in one place.
          </motion.p>
          <motion.div {...enter(0.28)} className="mt-7 flex flex-wrap gap-2.5">
            <Button variant="primary" size="lg" icon={<ArrowDown size={17} />} onClick={() => scrollToId('seats')}>
              Pick your seat
            </Button>
            <LinkButton to="/" size="lg" icon={<LayoutDashboard size={17} />}>
              Open my deck
            </LinkButton>
            <Button variant="ghost" size="lg" icon={<PlayCircle size={17} />} onClick={() => scrollToId('tour')}>
              60-second tour
            </Button>
          </motion.div>
          {DEMO_DATA && <LiveLine />}
        </div>
        <motion.div {...(calm ? {} : { initial: { opacity: 0, scale: 0.96 }, animate: { opacity: 1, scale: 1 }, transition: { duration: 1, delay: 0.15 } })} className="relative min-h-90 lg:min-h-140">
          <Orbits />
          <HarmonyMap mode="hero" autoplay height={mapHeight} className="relative z-1 w-full" />
          <div className="pointer-events-none absolute right-2 bottom-2 left-2 z-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11.5px] font-semibold text-muted sm:justify-end">
            <span>Flight Control in the middle: rules, not AI</span>
            <span>·</span>
            <span>Agents never talk to each other directly</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
