import { Check, Code2, GitPullRequest, GraduationCap, Hammer, Rocket, ShieldCheck, Table2, ToggleRight, X } from 'lucide-react';
import { useMemo } from 'react';
import { LevelBadge } from '../../../components/badges';
import { isOpen } from '../../../domain/engine/commandApprovals';
import { AUTO_FIXES } from '../../../data/commands';
import { useActions, useCan, usePersona } from '../../../store/hooks';
import { isOpenRequest } from '../../../store/selectors';
import { useStore } from '../../../store/useStore';
import { Badge } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { Kbd } from '../../../ui/Layout';
import { useRequestsWhere } from '../homeHooks';
import { Panel, RequestList } from './shared';

/** Developer: my builds, stories ready to build (H3) and the slash-command hint. */
export function DeveloperPanel() {
  const persona = usePersona();
  const builds = useRequestsWhere((r) => isOpenRequest(r) && r.builderId === persona.id && r.stepId !== 'h3', [persona.id]);
  const ready = useRequestsWhere((r) => isOpenRequest(r) && r.stepId === 'h3' && r.stepState === 'waiting' && (!r.builderId || r.builderId === persona.id), [persona.id]);
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <Panel icon={<Hammer size={18} />} eyebrow="H3 · Build choice" title="Ready for you to build" subtitle="Each branch already holds the spec pack and context.md from the project graph." to="/requests" toLabel="Requests">
        <RequestList items={ready} empty="No stories waiting at H3." />
        <p className="mt-3 text-[12.5px] text-muted">
          In a case file, type <Kbd>/agent build</Kbd> — the Coding agent reads back its plan and waits for your <Kbd>/confirm</Kbd>. Or build it yourself with your own AI assistant (Way A).
        </p>
      </Panel>
      <Panel icon={<Code2 size={18} />} eyebrow="My builds" title="Built by me" subtitle="Somebody else must review them: nobody approves their own work." to="/approvals" toLabel="Approvals">
        <RequestList items={builds} empty="Nothing in flight that you built." />
      </Panel>
    </div>
  );
}

/** Tech lead: reviews, lessons for every agent, table cards. */
export function TechLeadPanel() {
  const persona = usePersona();
  const reviews = useRequestsWhere((r) => isOpenRequest(r) && r.stepId === 'h4' && r.stepState === 'waiting' && r.builderId !== persona.id, [persona.id]);
  const lessons = useStore((s) => s.sim.lessons);
  const cards = useStore((s) => s.sim.tableCards);
  const { decideLesson } = useActions();
  const canLessons = useCan('memory.lessons');
  const proposed = lessons.filter((l) => l.status === 'proposed');
  const pendingCards = cards.filter((c) => c.status !== 'approved');
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <Panel icon={<GitPullRequest size={18} />} eyebrow="H4 · Code review" title="Reviews waiting" subtitle="Scan results come in plain words, HIGH and CRITICAL first." to="/approvals" toLabel="Review">
        <RequestList items={reviews} empty="No pull requests waiting." />
      </Panel>
      <Panel icon={<GraduationCap size={18} />} eyebrow="Memory" title="Teach every agent" subtitle="A lesson becomes a rule for all agents only after a tech lead says yes." to="/memory" toLabel="Memory">
        {proposed.length === 0 ? (
          <p className="text-[13px] text-muted">No lessons waiting.</p>
        ) : (
          <ul className="space-y-2">
            {proposed.slice(0, 2).map((l) => (
              <li key={l.id} className="rounded-xl border border-line bg-surface-2 p-3">
                <div className="text-[13.5px] font-semibold text-ink">“{l.text}”</div>
                <div className="mt-0.5 text-[12px] text-muted">From {l.fromKey}, proposed by the {l.proposedBy} agent</div>
                {canLessons && (
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" variant="good" icon={<Check size={14} />} onClick={() => decideLesson(l.id, true)}>
                      Make it a rule
                    </Button>
                    <Button size="sm" variant="ghost" icon={<X size={14} />} onClick={() => decideLesson(l.id, false)}>
                      Not a rule
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {pendingCards.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-2">
            <Table2 size={14} aria-hidden="true" /> Table cards to check:
            {pendingCards.map((c) => (
              <Badge key={c.table} tone={c.status === 'needs_review' ? 'warn' : 'neutral'}>
                {c.table}
              </Badge>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

/** Manager: releases (H6, L3), L3 keys and production switches. */
export function ManagerPanel() {
  const releases = useRequestsWhere((r) => isOpenRequest(r) && r.stepId === 'h6' && r.stepState === 'waiting', []);
  const commands = useStore((s) => s.sim.commandRequests);
  const switches = useStore((s) => s.sim.switches);
  const l3 = commands.filter((c) => isOpen(c) && c.level === 3);
  const prod = useMemo(
    () =>
      Object.entries(switches).map(([project, fixes]) => ({
        project,
        on: AUTO_FIXES.filter((f) => fixes[f.id]?.master).length,
        rollback: Boolean(fixes.rollback_smoke?.master),
      })),
    [switches],
  );
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <Panel icon={<Rocket size={18} />} eyebrow="H6 · L3" title="Releases waiting for your yes" subtitle="The rollback image is retagged before every production deploy." to="/approvals" toLabel="Decide">
        <RequestList items={releases} empty="No releases waiting." />
        {l3.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {l3.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2 text-[12.5px] text-ink">
                <LevelBadge level={3} /> <span className="min-w-0 flex-1 truncate">{c.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel icon={<ToggleRight size={18} />} eyebrow="Production" title="Auto-fix switches" subtitle="A switched-on rollback turns an L3 action into L1: do it, then tell, with an Undo." to="/controls" toLabel="Controls">
        <ul className="space-y-1.5">
          {prod.map((p) => (
            <li key={p.project} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2">
              <span className="min-w-0 flex-1 font-mono text-[12.5px] text-ink">{p.project}</span>
              <span className="text-[12px] text-muted">{p.on}/{AUTO_FIXES.length} on</span>
              {p.rollback ? (
                <Badge tone="good" icon={<ShieldCheck size={12} />}>Auto-rollback on</Badge>
              ) : (
                <Badge tone="warn">Auto-rollback off</Badge>
              )}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
