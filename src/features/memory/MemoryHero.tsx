import { motion } from 'framer-motion';
import { BookCheck, Brain, FileStack, GitCommitHorizontal, Network, ShieldCheck, Table2 } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { useStore } from '../../store/useStore';
import { Badge } from '../../ui/Badge';
import { Card } from '../../ui/Card';
import { Stat } from '../../ui/Layout';

interface Kind {
  icon: ReactNode;
  title: string;
  scope: string;
  lives: string;
  body: string;
  color: string;
}

const KINDS: Kind[] = [
  {
    icon: <Brain size={20} />,
    title: 'Working memory',
    scope: 'Inside one task',
    lives: 'Thrown away at DONE',
    body: 'What an agent holds while it works. Anything worth keeping goes to the case file before the task ends.',
    color: 'var(--uat)',
  },
  {
    icon: <FileStack size={20} />,
    title: 'Case file',
    scope: 'One per request',
    lives: 'From the first message to the release',
    body: 'Every agent reads it at the start of every task. That is how context survives the night and every hand-off.',
    color: 'var(--fc)',
  },
  {
    icon: <Network size={20} />,
    title: 'Long-term memory',
    scope: 'Every project',
    lives: 'Kept fresh on every merge and nightly',
    body: 'The project graph of code, database and documents, plus lessons a tech lead approved.',
    color: 'var(--memory)',
  },
];

function useReducedMotion(): boolean {
  const pref = useStore((s) => s.prefs.reduceMotion);
  return pref || (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/** The memory loop: task → case file → graph → back into the next task as a context pack. */
function MemoryLoop() {
  const reduced = useReducedMotion();
  const forward1 = 'M 190 70 L 400 70';
  const forward2 = 'M 500 70 L 710 70';
  const back = 'M 760 104 C 700 168, 200 168, 140 104';
  const dots = [
    { path: forward1, color: 'var(--fc)', dur: '2.6s', delay: '0s' },
    { path: forward2, color: 'var(--memory)', dur: '2.6s', delay: '1.3s' },
    { path: back, color: 'var(--accent)', dur: '4.2s', delay: '0.4s' },
  ];
  const nodes = [
    { x: 140, icon: <Brain size={22} />, label: 'Task', color: 'var(--uat)' },
    { x: 450, icon: <FileStack size={22} />, label: 'Case file', color: 'var(--fc)' },
    { x: 760, icon: <Network size={22} />, label: 'Project graph', color: 'var(--memory)' },
  ];
  return (
    <svg viewBox="0 0 900 180" className="h-auto w-full" role="img" aria-label="Working memory saves what matters to the case file at DONE; merged and approved work teaches the project graph; the graph feeds the next task as a context pack.">
      <defs>
        <marker id="mem-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="var(--line-2)" />
        </marker>
      </defs>
      <path d={forward1} stroke="var(--line-2)" strokeWidth={2} fill="none" markerEnd="url(#mem-arrow)" />
      <path d={forward2} stroke="var(--line-2)" strokeWidth={2} fill="none" markerEnd="url(#mem-arrow)" />
      <path d={back} stroke="var(--line-2)" strokeWidth={2} fill="none" strokeDasharray="6 6" markerEnd="url(#mem-arrow)" className="fd-dash" />
      <text x={295} y={56} textAnchor="middle" fontSize={13} fontWeight={600} fill="var(--muted)">
        at DONE: keep what matters
      </text>
      <text x={605} y={56} textAnchor="middle" fontSize={13} fontWeight={600} fill="var(--muted)">
        merged + approved: the graph learns
      </text>
      <text x={450} y={172} textAnchor="middle" fontSize={13} fontWeight={600} fill="var(--muted)">
        next task gets a context pack, sized to its job
      </text>
      {!reduced &&
        dots.map((d) => (
          <circle key={d.path} r={5} fill={d.color}>
            <animateMotion dur={d.dur} begin={d.delay} repeatCount="indefinite" path={d.path} />
          </circle>
        ))}
      {nodes.map((n, i) => (
        <motion.g key={n.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * i }}>
          <circle cx={n.x} cy={70} r={40} fill={`color-mix(in srgb, ${n.color} 14%, var(--surface))`} stroke={n.color} strokeWidth={2} />
          <foreignObject x={n.x - 12} y={58} width={24} height={24}>
            <div style={{ color: n.color, display: 'flex' }}>{n.icon}</div>
          </foreignObject>
          <text x={n.x} y={128} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--ink)">
            {n.label}
          </text>
        </motion.g>
      ))}
    </svg>
  );
}

export function MemoryHero() {
  const repos = useStore((s) => s.sim.repos);
  const lessons = useStore((s) => s.sim.lessons);
  const cards = useStore((s) => s.sim.tableCards);
  const stats = useMemo(() => {
    const dev = repos.filter((r) => r.branch === 'dev');
    return {
      facts: dev.reduce((s, r) => s + r.nodes, 0),
      synced: repos.filter((r) => r.status === 'synced').length,
      behind: repos.filter((r) => r.status !== 'synced'),
      rules: lessons.filter((l) => l.status === 'approved').length,
      pending: lessons.filter((l) => l.status === 'proposed').length,
      cardsOk: cards.filter((c) => c.status === 'approved').length,
    };
  }, [repos, lessons, cards]);
  return (
    <div className="mb-6 space-y-4">
      <Card padded={false} className="overflow-hidden">
        <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className="grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-1 lg:p-5">
            {KINDS.map((k, i) => (
              <motion.div key={k.title} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 * i }} className="flex gap-3 rounded-2xl border border-line bg-surface-2 p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${k.color} 16%, transparent)`, color: k.color }}>
                  {k.icon}
                </span>
                <div className="min-w-0">
                  <div className="font-display text-[16px] font-bold text-ink">{k.title}</div>
                  <div className="text-[12px] font-semibold text-ink-2">
                    {k.scope} · {k.lives}
                  </div>
                  <p className="mt-1 text-[13px] text-muted">{k.body}</p>
                </div>
              </motion.div>
            ))}
          </div>
          <div className="flex flex-col justify-center gap-3 border-t border-line bg-[radial-gradient(600px_220px_at_60%_40%,var(--accent-soft),transparent)] p-4 lg:border-t-0 lg:border-l">
            <MemoryLoop />
            <div className="mx-auto flex max-w-130 flex-wrap items-center justify-center gap-2 text-center text-[13px] text-ink-2">
              <ShieldCheck size={15} className="text-good" aria-hidden="true" />
              <span className="font-semibold text-ink">Every fact has a source, a commit and a status:</span>
              <Badge tone="good">fact</Badge>
              <Badge tone="warn">inferred</Badge>
              <Badge tone="memory">proposed</Badge>
            </div>
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Facts in the graph (dev)" value={stats.facts} icon={<Network size={14} />} tone="var(--memory)" hint="Nodes across every repo, from parsers and the catalog" />
        <Stat label="Repos and branches fresh" value={stats.synced} icon={<GitCommitHorizontal size={14} />} tone="var(--good)" compare={`of ${repos.length}`} hint={stats.behind.length ? `${stats.behind.map((r) => `${r.repo} ${r.branch}`).join(', ')} catching up` : repos.length ? 'Every answer is current' : 'No repos connected yet'} />
        <Stat label="Rules every agent follows" value={stats.rules} icon={<BookCheck size={14} />} tone="var(--accent)" hint={stats.pending ? `${stats.pending} lesson${stats.pending > 1 ? 's' : ''} waiting for a tech lead` : 'No lessons waiting'} />
        <Stat label="Table cards approved" value={stats.cardsOk} icon={<Table2 size={14} />} tone="var(--test)" compare={`of ${cards.length}`} hint="What the schema can’t say: units, timezones, rules" />
      </div>
    </div>
  );
}
