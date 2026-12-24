import { Award, Bot, Building2, Fuel, Medal, Moon, ShieldCheck, Timer } from 'lucide-react';
import { useMemo } from 'react';
import { DEMO_DATA } from '../../config/demoData';
import { DEPARTMENTS } from '../../data/org';
import { isUnset, usedRatio, valueOf } from '../../domain/budget';
import { trustRank } from '../../domain/crew';
import { pct } from '../../domain/format';
import type { Agent, DeptId } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { AgentAvatar } from '../../ui/Avatar';
import { Badge } from '../../ui/Badge';
import { Card, CardHeader } from '../../ui/Card';
import { deptVar } from '../../ui/colors';
import { ProgressBar } from '../../ui/Meters';

const MEDAL = ['var(--warn)', 'var(--faint)', 'var(--serious)'];
const MEDAL_WORD = ['Gold', 'Silver', 'Bronze'];

/** Demo on-time share until enough requests finish in the demo window. */
const ON_TIME_DEMO: Record<DeptId, number> = { tech: 0.78, ops: 0.84, finance: 0.81, admissions: 0.69, support: 0.88, hr: 0.9 };

interface DeptRow {
  id: DeptId;
  name: string;
  requests: number;
  /** Null: nothing to go by yet. */
  onTime: number | null;
  valuePerRupee: number | null;
  fuelLeft: number | null;
  score: number;
}

function MedalMark({ rank }: { rank: number }) {
  if (rank > 2) return <span className="w-6 text-center font-mono text-[13px] font-bold text-faint">{rank + 1}</span>;
  return (
    <span className="flex h-6 w-6 items-center justify-center rounded-full" style={{ background: `color-mix(in srgb, ${MEDAL[rank]} 22%, transparent)`, color: MEDAL[rank] }} title={`${MEDAL_WORD[rank]} medal`}>
      <Medal size={14} aria-label={`${MEDAL_WORD[rank]} medal`} />
    </span>
  );
}

function useDeptRows(): DeptRow[] {
  const requests = useStore((s) => s.sim.requests);
  const budgets = useStore((s) => s.sim.budgets);
  return useMemo(() => {
    const rows = DEPARTMENTS.map((d) => {
      const mine = requests.filter((r) => r.dept === d.id);
      const released = mine.filter((r) => r.status === 'closed' && r.outcome === 'Released and closed');
      const onTime = released.length >= 3 ? released.filter((r) => r.stepStartedAt <= r.dueAt).length / released.length : DEMO_DATA ? ON_TIME_DEMO[d.id] : released.length > 0 ? released.filter((r) => r.stepStartedAt <= r.dueAt).length / released.length : null;
      const b = budgets.find((x) => x.dept === d.id);
      const spent = Math.max(1, b?.spentMTD ?? 1);
      const valuePerRupee = DEMO_DATA || released.length > 0 ? valueOf(Math.max(released.length, 1)) / spent : null;
      const fuelLeft = !b || (!DEMO_DATA && isUnset(b)) || b.monthly <= 0 ? (DEMO_DATA ? 0 : null) : Math.max(0, 1 - usedRatio(b));
      const score = (onTime ?? 0) * 0.5 + Math.min(1, (valuePerRupee ?? 0) / 20) * 0.3 + (fuelLeft ?? 0) * 0.2;
      return { id: d.id, name: d.name, requests: mine.length, onTime, valuePerRupee, fuelLeft, score };
    });
    return rows.sort((a, b) => b.score - a.score);
  }, [requests, budgets]);
}

function teamBadges(rows: DeptRow[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const add = (id: string, b: string) => {
    out[id] = [...(out[id] ?? []), b];
  };
  // Nobody gets a badge for something nobody has done yet.
  const by = <K extends keyof DeptRow>(k: K) => [...rows].filter((r) => Number(r[k]) > 0).sort((a, b) => Number(b[k]) - Number(a[k]))[0]?.id;
  const saver = by('fuelLeft');
  const busy = by('requests');
  const onTime = by('onTime');
  if (saver) add(saver, 'Fuel saver');
  if (busy) add(busy, 'Busiest desk');
  if (onTime) add(onTime, 'On-time crew');
  return out;
}

export function DepartmentBoard() {
  const rows = useDeptRows();
  const badges = teamBadges(rows);
  return (
    <Card>
      <CardHeader icon={<Building2 size={18} />} eyebrow="Teams, never people" title="Department leaderboard" subtitle="Ranked on delivering on time, value for each ₹ of AI and keeping fuel in the tank." />
      <ol className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
            <MedalMark rank={DEMO_DATA || r.score > 0 ? i : 3 + i} />
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: deptVar(r.id) }} aria-hidden="true" />
            <span className="min-w-27.5 flex-1 text-[14px] font-bold text-ink">{r.name}</span>
            <span className="inline-flex items-center gap-1 text-[12.5px] text-ink-2" title="Released on or before the due date">
              <Timer size={13} aria-hidden="true" /> {r.onTime === null ? '–' : pct(r.onTime)} on time
            </span>
            <span className="inline-flex items-center gap-1 text-[12.5px] text-ink-2" title="Value of released work for each ₹1 of AI spend">
              <Award size={13} aria-hidden="true" /> {r.valuePerRupee === null ? '–' : `${r.valuePerRupee.toFixed(1)}×`} value per ₹
            </span>
            <span className="inline-flex w-32.5 items-center gap-1.5 text-[12.5px] text-ink-2" title="AI budget left this month">
              <Fuel size={13} aria-hidden="true" />
              {r.fuelLeft === null ? 'no budget set' : (
                <>
                  <ProgressBar value={r.fuelLeft} height={6} color={r.fuelLeft < 0.2 ? 'var(--serious)' : 'var(--good)'} label={`${r.name}: fuel left`} />
                  {pct(r.fuelLeft)}
                </>
              )}
            </span>
            <span className="flex w-full flex-wrap gap-1.5 sm:w-auto">
              {(badges[r.id] ?? []).map((b) => (
                <Badge key={b} tone="warn">
                  {b}
                </Badge>
              ))}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[12px] text-muted">{DEMO_DATA ? 'On-time shares are demo figures until enough requests finish. ' : 'Filled from released requests and this month’s spend. '}We rank teams and agents, never individual people.</p>
    </Card>
  );
}

function agentBadge(a: Agent, top: Record<string, string>): string | undefined {
  return top[a.id];
}

export function AgentBoard() {
  const agents = useStore((s) => s.sim.agents);
  const { rows, top } = useMemo(() => {
    const live = agents.filter((a) => a.status !== 'planned' && a.status !== 'retired' && a.stats.jobsDone > 0).sort((a, b) => b.trust - a.trust);
    const t: Record<string, string> = {};
    const mostJobs = [...live].sort((a, b) => b.stats.jobsDone - a.stats.jobsDone)[0];
    const bestReadback = [...live].sort((a, b) => b.stats.readbackMatch - a.stats.readbackMatch)[0];
    if (mostJobs) t[mostJobs.id] = 'Night owl';
    if (bestReadback && !t[bestReadback.id]) t[bestReadback.id] = 'Never guesses';
    return { rows: live, top: t };
  }, [agents]);
  return (
    <Card>
      <CardHeader icon={<Bot size={18} />} eyebrow="Earned, not given" title="Agent leaderboard" subtitle="Trust comes from evidence: readbacks that matched, work accepted first time, jobs done. It never lowers an approval level." />
      {rows.length === 0 && <p className="text-[13.5px] text-muted">No agent has finished a job yet.</p>}
      <ol className="space-y-2">
        {rows.map((a, i) => (
          <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
            <MedalMark rank={i} />
            <AgentAvatar agent={a} size="sm" />
            <span className="min-w-30 flex-1">
              <span className="block text-[14px] font-bold text-ink">{a.name}</span>
              <span className="block text-[11.5px] text-muted">{a.stats.jobsDone.toLocaleString('en-IN')} jobs</span>
            </span>
            <Badge tone="accent" icon={<ShieldCheck size={12} />}>
              {trustRank(a.trust)} · {a.trust}
            </Badge>
            <span className="text-[12.5px] text-ink-2" title="Accepted without rework">
              {pct(a.stats.firstPass)} first time
            </span>
            <span className="text-[12.5px] text-ink-2" title="Readbacks that matched the hand-off on the first try">
              {pct(a.stats.readbackMatch)} readbacks matched
            </span>
            {agentBadge(a, top) && (
              <Badge tone="warn" icon={<Moon size={12} />}>
                {agentBadge(a, top)}
              </Badge>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
