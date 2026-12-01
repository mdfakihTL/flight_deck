import { CloudCog, Coins, Download, KeyRound, Network, Warehouse } from 'lucide-react';
import { useMemo } from 'react';
import { isOpen } from '../../../domain/engine/commandApprovals';
import { rupees } from '../../../domain/format';
import type { AgentStatus } from '../../../domain/types';
import { useStore } from '../../../store/useStore';
import { Badge } from '../../../ui/Badge';
import { LinkButton } from '../../../ui/Button';
import { BarList } from '../../../ui/charts';
import { laneVar } from '../../../ui/colors';
import { TimeAgo } from '../../../ui/Layout';
import { LevelBadge } from '../../../components/badges';
import { MiniStat, Panel } from './shared';

const STATUS_WORD: Partial<Record<AgentStatus, string>> = { live: 'Live', paused: 'Paused', resting: 'Resting (ceiling)', draft: 'Draft', trial: 'Trial', shadow: 'Shadow' };

/** Pipeline owner: crew health, cost today against ceilings, and the Hangar. */
export function AdminPanel() {
  const agents = useStore((s) => s.sim.agents);
  const { counts, bars } = useMemo(() => {
    const onFloor = agents.filter((a) => a.status !== 'planned' && a.status !== 'retired');
    const c = onFloor.reduce<Record<string, number>>((m, a) => ({ ...m, [a.status]: (m[a.status] ?? 0) + 1 }), {});
    const b = onFloor
      .filter((a) => a.status === 'live' || a.status === 'resting' || a.status === 'paused')
      .sort((x, y) => y.stats.costToday - x.stats.costToday)
      .slice(0, 7)
      .map((a) => ({ id: a.id, label: a.name, value: Math.round(a.stats.costToday), color: laneVar(a.lane), marker: a.budget.dailyCeiling }));
    return { counts: c, bars: b };
  }, [agents]);
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <Panel icon={<Warehouse size={18} />} eyebrow="Crew health" title="Agents on the floor" subtitle="Draft agents trial on past requests, then shadow live work, before going live." to="/crew" toLabel="Crew">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.entries(counts).map(([status, n]) => (
            <MiniStat key={status} label={STATUS_WORD[status as AgentStatus] ?? status} value={n} />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <LinkButton to="/hangar" size="sm" variant="primary" icon={<Warehouse size={14} />}>
            Build an agent
          </LinkButton>
          <LinkButton to="/hangar/import" size="sm" icon={<Download size={14} />}>
            Import a team’s agent card
          </LinkButton>
        </div>
      </Panel>
      <Panel icon={<Coins size={18} />} eyebrow="Today" title="Spend against each agent’s ceiling" subtitle="The line is the daily ceiling. At the line, an agent rests until midnight." to="/budgets" toLabel="Budgets">
        <BarList data={bars} format={(v) => rupees(v)} max={Math.max(1000, ...bars.map((b) => b.marker ?? 0))} />
      </Panel>
    </div>
  );
}

/** Cloud & Infra: the second key on infrastructure, sandboxes and spend asks, graph freshness. */
export function CloudPanel() {
  const commands = useStore((s) => s.sim.commandRequests);
  const repos = useStore((s) => s.sim.repos);
  const keys = commands.filter((c) => isOpen(c) && c.needs.some((g) => g.includes('cloud')));
  const asks = commands.filter((c) => isOpen(c) && (c.commandId === 'sandbox_request' || c.commandId === 'big_spend'));
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <Panel icon={<KeyRound size={18} />} eyebrow="L4 · second key" title="Infrastructure changes" subtitle="IAM, secrets and network change only through the IT portal, with two keys." to="/approvals" toLabel="Keys">
        <ul className="space-y-2">
          {[...keys, ...asks].map((c) => (
            <li key={c.id} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2 text-[13px] text-ink">
              <LevelBadge level={c.level} />
              <span className="min-w-0 flex-1">{c.detail}</span>
            </li>
          ))}
          {keys.length + asks.length === 0 && <li className="text-[13px] text-muted">Nothing waiting for Cloud & Infra.</li>}
        </ul>
      </Panel>
      <Panel icon={<Network size={18} />} eyebrow="Project graph" title="Is the graph fresh?" subtitle="Re-indexed on every merge and every night. Agents say so when it’s behind." to="/memory" toLabel="Memory">
        <ul className="space-y-1.5">
          {repos.slice(0, 6).map((r) => (
            <li key={`${r.repo}-${r.branch}`} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-1.5 text-[12.5px]">
              <CloudCog size={14} className="text-muted" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate font-mono text-ink">
                {r.repo}@{r.branch}
              </span>
              <TimeAgo at={r.lastRun} className="hidden text-muted sm:inline" />
              <Badge tone={r.status === 'synced' ? 'good' : r.status === 'behind' || r.status === 'indexing' ? 'warn' : 'bad'}>{r.status}</Badge>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
