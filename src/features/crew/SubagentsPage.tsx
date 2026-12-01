import { Lightbulb, Plus, Puzzle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { NeedRole } from '../../components/RoleHints';
import { canUseSubagent } from '../../domain/crew';
import { LANES } from '../../domain/roles';
import type { Lane, Subagent, SubagentKind, SubagentScope } from '../../domain/types';
import { useActions, useCan } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Button, LinkButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Segmented } from '../../ui/Controls';
import { EmptyState, PageHeader, Section } from '../../ui/Layout';
import { KIND_INFO } from './crewHelpers';
import { NewSubagentModal } from './subagents/NewSubagentModal';
import { SharingRules } from './subagents/SharingRules';
import { SubagentRow } from './subagents/SubagentRow';

type LaneFilter = Lane | 'any' | 'all';
type KindFilter = SubagentKind | 'all';

const GROUPS: { scope: SubagentScope; title: string; plain: string }[] = [
  { scope: 'shared', title: 'Shared by everyone', plain: 'Common services every agent can call. Stateless and wall-safe.' },
  { scope: 'restricted', title: 'Restricted', plain: 'Used by the agents on their list. They cross a wall only when wall-safe.' },
  { scope: 'exclusive', title: 'Exclusive', plain: 'Belong to one main agent. Lane-private ones never leave their lane.' },
];

interface Refusal {
  text: string;
  wall: boolean;
}

function useFiltered(subs: Subagent[], lane: LaneFilter, kind: KindFilter): Subagent[] {
  return useMemo(() => subs.filter((s) => (lane === 'all' || s.lane === lane) && (kind === 'all' || s.kind === kind)), [subs, lane, kind]);
}

export function SubagentsPage() {
  const subs = useStore((s) => s.sim.subagents);
  const agents = useStore((s) => s.sim.agents);
  const { shareSubagent } = useActions();
  const canEdit = useCan('subagents.manage');
  const [lane, setLane] = useState<LaneFilter>('all');
  const [kind, setKind] = useState<KindFilter>('all');
  const [creating, setCreating] = useState(false);
  const [shakes, setShakes] = useState<Record<string, number>>({});
  const [refusals, setRefusals] = useState<Record<string, Refusal>>({});
  const filtered = useFiltered(subs, lane, kind);

  const jump = () => {
    setLane('all');
    setKind('all');
    // Wait a frame so a row hidden by a filter is back on the page before scrolling to it.
    requestAnimationFrame(() => {
      const el = document.getElementById('sub-hidden-test-writer');
      el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    });
  };

  const give = (subId: string, agentId: string) => {
    const sub = subs.find((s) => s.id === subId);
    const agent = agents.find((a) => a.id === agentId);
    if (!sub || !agent) return;
    const check = canUseSubagent(sub, agent);
    const ok = shareSubagent(subId, agentId);
    if (ok) {
      setRefusals((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== subId)));
      return;
    }
    setRefusals((r) => ({ ...r, [subId]: { text: check.reason, wall: Boolean(check.wall) } }));
    if (check.wall) setShakes((s) => ({ ...s, [subId]: (s[subId] ?? 0) + 1 }));
  };

  return (
    <>
      <PageHeader
        eyebrow="Crew · subagents"
        icon={<Puzzle size={14} />}
        title="Small specialists, shared with care"
        lede="Main agents call subagents for focused jobs. Some serve everyone, some serve a few, some belong to one agent. None of them keeps a memory of its own, and walls decide who may use what."
        actions={
          <>
            <LinkButton to="/crew" variant="ghost">
              Back to the crew
            </LinkButton>
            {canEdit && (
              <Button variant="primary" icon={<Plus size={16} />} onClick={() => setCreating(true)}>
                New subagent
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 space-y-4">
        <SharingRules />
        <Card className="border-dashed" accent="var(--warn)">
          <div className="flex items-start gap-3">
            <Lightbulb size={20} className="mt-0.5 shrink-0 text-warn-ink" />
            <div>
              <div className="font-display text-[16px] font-bold text-ink">Try it: meet a wall</div>
              <p className="mt-1 text-[13.5px] text-ink-2">
                Give the <b>Hidden Test Writer</b> to the <b>Coding</b> agent. The wall holds: builders never get the tests written to check them.
              </p>
              <button type="button" onClick={jump} className="mt-2 inline-block text-[13px] font-semibold text-accent hover:underline">
                Jump to the Hidden Test Writer
              </button>
            </div>
          </div>
          {!canEdit && <NeedRole className="mt-3" permission="subagents.manage" why="Only the pipeline owner shares subagents." />}
        </Card>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented<LaneFilter>
          size="sm"
          label="Lane"
          value={lane}
          onChange={setLane}
          options={[
            { value: 'all', label: 'All lanes' },
            { value: 'any', label: 'Shared' },
            ...(['business', 'build', 'test', 'platform'] as Lane[]).map((l) => ({ value: l as LaneFilter, label: LANES[l].label })),
          ]}
        />
        <Segmented<KindFilter>
          size="sm"
          label="Kind"
          value={kind}
          onChange={setKind}
          options={[{ value: 'all', label: 'All kinds' }, ...(['ai', 'rules', 'tool'] as SubagentKind[]).map((k) => ({ value: k as KindFilter, label: KIND_INFO[k].label }))]}
        />
        <span className="ml-auto text-[13px] text-muted">
          {filtered.length} of {subs.length} subagents
        </span>
      </div>

      {filtered.length === 0 && <EmptyState icon={<Puzzle size={22} />} title="No subagents match" body="Try another lane or kind." />}
      {GROUPS.map((g) => {
        const rows = filtered.filter((s) => s.scope === g.scope);
        if (!rows.length) return null;
        return (
          <Section key={g.scope} title={`${g.title} · ${rows.length}`} subtitle={g.plain}>
            <ul className="space-y-3">
              {rows.map((s) => (
                <SubagentRow key={s.id} sub={s} agents={agents} canEdit={canEdit} shake={shakes[s.id] ?? 0} refusal={refusals[s.id]} onGive={give} />
              ))}
            </ul>
          </Section>
        );
      })}
      <NewSubagentModal open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
