import { ArrowRightLeft, Eye, EyeOff, Fingerprint, GitCompare, Lock, UserX, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LANES } from '../../domain/roles';
import type { Lane } from '../../domain/types';
import { AgentAvatar } from '../../ui/Avatar';
import { Card } from '../../ui/Card';
import { laneVar } from '../../ui/colors';
import { Section } from '../../ui/Layout';
import { useAgentsLite, type AgentLite } from './useAgentsLite';
import { WallDiagram } from './WallDiagram';

const WALLED: Lane[] = ['business', 'build', 'test', 'uat'];

const SAYS_YES: Record<Lane, string> = {
  business: 'H0 picks items · H2 approves BRD + mockup',
  build: 'H3 build choice · H4 reviews someone else’s code · H6 release',
  test: 'Test sign-off with evidence · security findings',
  uat: 'H5 acceptance',
  platform: 'L4 second keys (Cloud, Security)',
};

const RULES: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Fingerprint, title: 'One identity per persona', body: 'Each agent has its own AWS role, memory and instructions. The lanes share only the case file.' },
  { icon: ArrowRightLeft, title: 'Only finished work crosses', body: 'Flight Control passes documents and builds across a wall, never conversation or prompts.' },
  { icon: EyeOff, title: 'Tests come first, some stay hidden', body: 'Tester agents write acceptance tests from the BRD before code. The Coding agent gets the criteria, not the tests.' },
  { icon: GitCompare, title: 'A different checker', body: 'Checking agents run on a different model, or at least different settings, from the building agents.' },
  { icon: UserX, title: 'Nobody approves their own work', body: 'Flight Control keeps a “who touched this” record. If you built it, the approval moves to the next person.' },
  { icon: Lock, title: 'Locked test files', body: 'Acceptance tests live in tests/acceptance/, owned by QA through CODEOWNERS. A Coding-agent PR that edits them is blocked.' },
];

function LaneColumn({ lane, agents }: { lane: Lane; agents: AgentLite[] }) {
  const info = LANES[lane];
  return (
    <Card padded={false} className="overflow-hidden">
      <div className="h-1.5" style={{ background: laneVar(lane) }} aria-hidden="true" />
      <div className="space-y-3 p-4">
        <div>
          <div className="font-display text-[18px] font-extrabold text-ink">{info.label}</div>
          <div className="text-[12.5px] text-muted">{info.plain}</div>
        </div>
        <div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-faint">People</div>
          <div className="text-[13.5px] text-ink">{info.people}</div>
        </div>
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-faint">Their agents</div>
          {agents.length ? (
            <ul className="flex flex-wrap gap-1.5">
              {agents.map((a) => (
                <li key={a.id}>
                  <Link to={`/crew/agents/${a.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 py-0.5 pr-2.5 pl-0.5 text-[12.5px] font-semibold text-ink hover:border-line-2" style={{ opacity: a.status === 'planned' ? 0.55 : 1 }} title={a.status === 'planned' ? `Joins in Phase ${a.phase}` : a.status}>
                    <AgentAvatar agent={a} size="xs" />
                    {a.name}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-[12.5px] text-muted">People only; Flight Control brings them the UAT guide.</div>
          )}
        </div>
        <div className="flex gap-2 text-[13px]">
          <Eye size={14} className="mt-0.5 shrink-0 text-good-ink" />
          <span className="text-ink-2">
            <b className="text-ink">Sees:</b> {info.sees}
          </span>
        </div>
        <div className="flex gap-2 text-[13px]">
          <EyeOff size={14} className="mt-0.5 shrink-0 text-bad-ink" />
          <span className="text-ink-2">
            <b className="text-ink">Never:</b> {info.never}
          </span>
        </div>
        <div className="rounded-xl bg-surface-2 px-3 py-2 text-[12.5px] text-ink-2">
          <b className="text-ink">Says yes at:</b> {SAYS_YES[lane]}
        </div>
      </div>
    </Card>
  );
}

export function WallsTab() {
  const agents = useAgentsLite();
  return (
    <div className="space-y-8">
      <Section title="Four lanes, walled off" subtitle="Whoever builds something can’t be the one who certifies it. That holds for people and for agents.">
        <WallDiagram />
      </Section>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
        {WALLED.map((l) => (
          <LaneColumn key={l} lane={l} agents={agents.filter((a) => a.lane === l)} />
        ))}
      </div>
      <Section detail title="Six rules that make the walls real" subtitle="Enforced in plain code by Flight Control, AWS roles and CODEOWNERS, not by asking a model nicely.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {RULES.map((r, i) => (
            <div key={r.title} className="flex gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--wall)_10%,var(--surface))] text-wall">
                <r.icon size={19} />
              </span>
              <div>
                <div className="text-[12px] font-bold text-faint">Rule {i + 1}</div>
                <div className="font-display text-[15.5px] font-bold text-ink">{r.title}</div>
                <p className="mt-0.5 text-[13px] text-muted">{r.body}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>
      <p className="text-[13px] text-muted">
        Platform roles (pipeline owner, Security, Cloud &amp; Infra) sit outside the lanes: they see configuration, logs and summaries, and never build or certify product work.
      </p>
    </div>
  );
}
