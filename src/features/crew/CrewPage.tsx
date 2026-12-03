import { AnimatePresence, motion } from 'framer-motion';
import { Activity, Bot, Puzzle, Repeat2, Warehouse } from 'lucide-react';
import { useMemo, useState } from 'react';
import { rupees } from '../../domain/format';
import { useStore } from '../../store/useStore';
import { LinkButton } from '../../ui/Button';
import { PageHeader, Section, Stat } from '../../ui/Layout';
import { AgentGrid } from './AgentGrid';
import { AgentPanel, MapGuide } from './AgentPanel';
import { activeCountsKey, isLiveAgent, parseCounts } from './crewHelpers';
import { HarmonyMap } from './harmony/HarmonyMap';
import { ShareMatrix } from './ShareMatrix';

function CrewStats() {
  const agents = useStore((s) => s.sim.agents);
  const subagents = useStore((s) => s.sim.subagents);
  const countsKey = useStore((s) => activeCountsKey(s.sim));
  const stats = useMemo(() => {
    const live = agents.filter(isLiveAgent);
    const counts = parseCounts(countsKey);
    const working = Object.values(counts).reduce((s, n) => s + n, 0);
    const subsLive = subagents.filter((s) => s.status !== 'planned');
    const readback = live.length ? live.reduce((s, a) => s + a.stats.readbackMatch, 0) / live.length : 0;
    const spent = live.reduce((s, a) => s + a.stats.costToday, 0);
    const ceiling = live.reduce((s, a) => s + a.budget.dailyCeiling, 0);
    return {
      live: live.length,
      working,
      subs: subsLive.length,
      shared: subsLive.filter((s) => s.scope === 'shared').length,
      exclusive: subsLive.filter((s) => s.scope === 'exclusive').length,
      readback,
      spent,
      ceiling,
    };
  }, [agents, subagents, countsKey]);
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Agents on the floor" value={stats.live} icon={<Bot size={14} />} compare="Each with one job and a list of things it must never do" />
      <Stat label="Jobs being worked on now" value={stats.working} icon={<Activity size={14} />} tone="var(--good)" compare="Agents keep going at night; people decide in the morning" />
      <Stat label="Subagents helping" value={stats.subs} icon={<Puzzle size={14} />} tone="var(--fc)" compare={`${stats.shared} shared by everyone · ${stats.exclusive} exclusive`} />
      <Stat
        label="Readbacks right first time"
        value={Math.round(stats.readback * 100)}
        format={(n) => `${Math.round(n)}%`}
        icon={<Repeat2 size={14} />}
        tone="var(--memory)"
        compare={`Spend today ${rupees(stats.spent)} of ${rupees(stats.ceiling)} in ceilings`}
      />
    </div>
  );
}

export function CrewPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const agent = useStore((s) => (selected ? s.sim.agents.find((a) => a.id === selected) : undefined));
  return (
    <>
      <PageHeader
        eyebrow="Crew"
        icon={<Bot size={14} />}
        title="Your crew, working in harmony"
        lede="Main agents do the work that needs no judgement. Small subagents help them. They never talk to each other directly: Flight Control routes every hand-off, each one is read back first, and the lanes share only memory."
        actions={
          <>
            <LinkButton to="/crew/subagents" icon={<Puzzle size={15} />}>
              Subagents
            </LinkButton>
            <LinkButton to="/hangar" variant="primary" icon={<Warehouse size={15} />}>
              Build an agent
            </LinkButton>
          </>
        }
      />
      <CrewStats />
      <div className="mb-10 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <HarmonyMap mode="full" height={640} selectedId={selected} onSelectAgent={(id) => setSelected((cur) => (cur === id ? null : id))} />
        <AnimatePresence mode="wait">
          <motion.div key={agent?.id ?? 'guide'} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.18 }} className="xl:sticky xl:top-20 xl:self-start">
            {agent ? <AgentPanel agent={agent} onClose={() => setSelected(null)} /> : <MapGuide />}
          </motion.div>
        </AnimatePresence>
      </div>
      <Section title="Main agents" subtitle="Character cards: what each agent is for, how far it is trusted, how busy it is and what it spends.">
        <AgentGrid />
      </Section>
      <Section detail title="What they share" subtitle="The lanes are walled off. This is everything that crosses.">
        <ShareMatrix />
      </Section>
    </>
  );
}
