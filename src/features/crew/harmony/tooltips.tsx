import type { ReactNode } from 'react';
import { LANES } from '../../../domain/roles';
import type { Lane } from '../../../domain/types';
import { laneVar } from '../../../ui/colors';
import { KIND_INFO, phaseInfo, SCOPE_INFO } from '../crewHelpers';
import type { HoverTarget } from './layers';
import type { HAgent, HSub } from './useHarmonyData';

/** Plain-words tooltip content for anything on the crew map. */

const MEMORY_TEXT: Record<string, { title: string; body: string }> = {
  graph: { title: 'Project graph', body: 'What exists in the code and the database, and how it connects. Each agent gets a context pack sized to its job. Walls apply: hidden tests never reach the build lane.' },
  case: { title: 'Case file', body: 'One per request, from the first message to the release. Every agent reads it before it starts and adds to it when it finishes, so nothing is lost overnight.' },
  lessons: { title: 'Lessons', body: 'What the team learned from finished work. A lesson becomes a rule for every agent only after a tech lead approves it.' },
};

function Title({ children, dot }: { children: ReactNode; dot?: string }) {
  return (
    <div className="mb-0.5 flex items-center gap-1.5 font-bold text-ink">
      {dot && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: dot }} aria-hidden="true" />}
      {children}
    </div>
  );
}

export function tooltipContent(t: HoverTarget, agents: HAgent[], subs: HSub[], names: Record<string, string>): ReactNode {
  if (t.kind === 'hub') {
    return (
      <>
        <Title dot="var(--fc)">Flight Control · rules, not AI</Title>
        <p className="text-ink-2">Plain software with fixed rules. It is the only route between agents, and between agents and people. Agents never message each other directly.</p>
      </>
    );
  }
  if (t.kind === 'memory') {
    const m = MEMORY_TEXT[t.id];
    return (
      <>
        <Title dot="var(--memory)">{m?.title}</Title>
        <p className="text-ink-2">{m?.body}</p>
      </>
    );
  }
  if (t.kind === 'wall') {
    const [a, b] = t.id.split('|') as [Lane, Lane];
    return (
      <>
        <Title dot="var(--wall)">
          Wall: {LANES[a]?.label} | {LANES[b]?.label}
        </Title>
        <p className="text-ink-2">Only finished work crosses, through Flight Control. Never conversations, drafts or prompts. Nobody approves their own work.</p>
      </>
    );
  }
  if (t.kind === 'agent') {
    const a = agents.find((x) => x.id === t.id);
    if (!a) return null;
    const status = a.planned ? `Joins in ${phaseInfo(a.phase).label} · ${phaseInfo(a.phase).when}` : a.status === 'paused' ? 'Paused: its jobs wait where they are' : a.active > 0 ? `Working on ${a.active} job${a.active > 1 ? 's' : ''} now` : 'Idle, ready for the next hand-off';
    return (
      <>
        <Title dot={laneVar(a.lane)}>
          {a.name} agent <span className="font-semibold text-muted">· {LANES[a.lane].label}</span>
        </Title>
        <p className="text-ink-2">{a.mission}</p>
        <p className="mt-1 font-semibold text-ink">{status}</p>
        {!a.planned && <p className="mt-0.5 text-muted">Click for its card.</p>}
      </>
    );
  }
  if (t.kind === 'sub') {
    const s = subs.find((x) => x.id === t.id);
    if (!s) return null;
    const users = s.usedBy.map((id) => names[id]?.replace(' agent', '') ?? id);
    return (
      <>
        <Title dot={s.lane === 'any' ? 'var(--fc)' : laneVar(s.lane)}>
          {s.name} <span className="font-semibold text-muted">· {KIND_INFO[s.kind].label}</span>
        </Title>
        <p className="text-ink-2">{s.purpose}</p>
        <p className="mt-1 text-muted">
          {SCOPE_INFO[s.scope].label}
          {s.wallSafe ? ' · can cross walls (no memory, finished work only)' : ' · stays in its lane'}
        </p>
        {users.length > 0 && <p className="mt-0.5 font-semibold text-ink">Used by: {users.join(', ')}</p>}
      </>
    );
  }
  return null;
}
