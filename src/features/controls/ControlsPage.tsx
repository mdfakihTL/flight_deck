import { BedDouble, CirclePause, CirclePlay, PauseCircle, SlidersHorizontal, Zap } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { LocalOnlyNote } from '../../components/LocalOnlyNote';
import { DEMO_DATA } from '../../config/demoData';
import { useCanOpen } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { LinkButton } from '../../ui/Button';
import { EmptyState, PageHeader, Section } from '../../ui/Layout';
import { AgentPauseBoard } from './AgentPauseBoard';
import { BreachDrill } from './BreachDrill';
import { boardAgents, heldItems } from './controlsData';
import { HeldItems } from './HeldItems';
import { Switchboard } from './Switchboard';

function Counter({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2 shadow-card">
      <span className="text-muted">{icon}</span>
      <span className="font-display text-[20px] font-extrabold leading-none text-ink tabular-nums">{value}</span>
      <span className="text-[12.5px] font-semibold text-muted">{label}</span>
    </div>
  );
}

/** One switch pauses anything: auto-fix switches, agents, single items, and the breach drill. */
export function ControlsPage() {
  const agents = useStore((s) => s.sim.agents);
  const requests = useStore((s) => s.sim.requests);
  const board = useMemo(() => boardAgents(agents), [agents]);
  const hasProjects = useStore((s) => Object.keys(s.sim.switches).length > 0);
  const held = useMemo(() => heldItems(requests).length, [requests]);
  const canOpen = useCanOpen();
  return (
    <>
      <PageHeader
        eyebrow="Controls"
        icon={<SlidersHorizontal size={14} />}
        title="One switch pauses anything"
        lede="Any agent, any single request or the whole floor can be stopped in one click, and every automatic fix is a switch a named person turned on. Nothing here deletes work: paused jobs wait where they are."
      >
        <div className="mt-4 flex flex-wrap gap-2">
          <Counter icon={<CirclePlay size={16} />} label="agents live" value={board.filter((a) => a.status === 'live').length} />
          <Counter icon={<CirclePause size={16} />} label="paused" value={board.filter((a) => a.status === 'paused').length} />
          <Counter icon={<BedDouble size={16} />} label="resting" value={board.filter((a) => a.status === 'resting').length} />
          <Counter icon={<PauseCircle size={16} />} label="items held" value={held} />
        </div>
      </PageHeader>
      <LocalOnlyNote>These switches aren’t connected to the real agents yet. Pausing here is remembered in this browser only; it does not stop the agents that work on live requests. To stop a live request, put it on hold.</LocalOnlyNote>
      <Section
        title="Watch and self-heal"
        subtitle="Automatic fixes, per action, per project and per environment. Production switches belong to the manager."
        actions={DEMO_DATA && canOpen('/automations') ? <LinkButton to="/automations" size="sm" icon={<Zap size={14} />}>Make your own automation</LinkButton> : undefined}
      >
        {hasProjects ? <Switchboard /> : <EmptyState icon={<SlidersHorizontal size={20} />} title="No projects connected yet" body="Each project gets its own switches here, for dev, UAT and production, once it is connected to the pipeline." />}
      </Section>
      <Section title="Agents" subtitle="Pause one agent, or all of them.">
        <AgentPauseBoard />
      </Section>
      <Section title="Held items" subtitle="Requests where agents are switched off, or that are waiting on hold.">
        <HeldItems />
      </Section>
      {DEMO_DATA && (
        <Section detail title="Breach drill" subtitle="Practise the first minutes of a personal-data incident.">
          <BreachDrill />
        </Section>
      )}
    </>
  );
}
