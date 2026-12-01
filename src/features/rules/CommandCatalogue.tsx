import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LevelBadge } from '../../components/badges';
import { COMMANDS } from '../../data/commands';
import { LEVELS, scoreCatalogCommand } from '../../domain/levels';
import type { Level } from '../../domain/types';
import { AgentAvatar } from '../../ui/Avatar';
import { Badge } from '../../ui/Badge';
import { Card, CardHeader } from '../../ui/Card';
import { Segmented, inputClass } from '../../ui/Controls';
import { EmptyState } from '../../ui/Layout';
import { FactorBars } from './FactorPicker';
import { useAgentsLite } from './useAgentsLite';

type Filter = 'all' | `${Level}`;

const ROWS = COMMANDS.map((c) => ({ cmd: c, level: scoreCatalogCommand(c).level }));

export function CommandCatalogue() {
  const agents = useAgentsLite();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ROWS.filter((r) => (filter === 'all' || String(r.level) === filter) && (!q || `${r.cmd.label} ${r.cmd.plain} ${r.cmd.slash ?? ''} ${r.cmd.id}`.toLowerCase().includes(q)));
  }, [query, filter]);
  return (
    <Card padded={false}>
      <div className="px-5 pt-5">
        <CardHeader eyebrow="Command catalogue" title={`${COMMANDS.length} commands, each scored once by fixed rules`} subtitle="Agents can only ask for what is listed here. Anything else is blocked and goes to L3." />
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="relative min-w-55 flex-1">
            <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
            <input className={`${inputClass} pl-9`} placeholder="Search commands, eg rollback" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search commands" />
          </label>
          <Segmented<Filter>
            size="sm"
            label="Filter by level"
            value={filter}
            onChange={setFilter}
            options={[{ value: 'all', label: 'All' }, ...([0, 1, 2, 3, 4] as const).map((l) => ({ value: `${l}` as Filter, label: `L${l}` }))]}
          />
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="px-5 pb-5">
          <EmptyState title="No command matches" body="Try another word, or a different level." />
        </div>
      ) : (
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-230 border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-line text-[12px] text-muted">
                <th className="px-5 py-2 font-semibold">Command</th>
                <th className="px-3 py-2 font-semibold">Factors</th>
                <th className="px-3 py-2 font-semibold">Level</th>
                <th className="px-3 py-2 font-semibold">Rules</th>
                <th className="px-5 py-2 font-semibold">Agents allowed</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ cmd, level }) => {
                const allowed = cmd.agentIds.map((id) => agents.find((a) => a.id === id)).filter((a): a is NonNullable<typeof a> => Boolean(a));
                return (
                  <tr key={cmd.id} className="border-b border-line align-top last:border-0 hover:bg-surface-2">
                    <td className="px-5 py-2.5">
                      <div className="font-semibold text-ink">{cmd.label}</div>
                      <div className="text-[12.5px] text-muted">{cmd.plain}</div>
                      {cmd.slash && <div className="mt-0.5 font-mono text-[11.5px] text-ink-2">{cmd.slash}</div>}
                    </td>
                    <td className="px-3 py-2.5">
                      <FactorBars factors={cmd.factors} />
                    </td>
                    <td className="px-3 py-2.5">
                      <LevelBadge level={level} />
                      <div className="mt-1 text-[11.5px] text-muted">{LEVELS[level].name}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {cmd.floor !== undefined && <Badge>Floor L{cmd.floor}</Badge>}
                        {cmd.ownerList && <Badge tone="bad">Owner list</Badge>}
                        {cmd.switchable && <Badge tone="good">Switchable</Badge>}
                        {cmd.factors.data >= 2 && <Badge tone="warn">Personal data</Badge>}
                      </div>
                    </td>
                    <td className="px-5 py-2.5">
                      {allowed.length ? (
                        <div className="flex flex-wrap items-center gap-1">
                          {allowed.slice(0, 6).map((a) => (
                            <Link key={a.id} to={`/crew/agents/${a.id}`} title={`${a.name}${a.status === 'planned' ? ' (planned)' : ''}`} style={{ opacity: a.status === 'planned' ? 0.5 : 1 }}>
                              <AgentAvatar agent={a} size="sm" />
                            </Link>
                          ))}
                          {allowed.length > 6 && <span className="text-[12px] text-muted">+{allowed.length - 6}</span>}
                        </div>
                      ) : (
                        <span className="text-[12.5px] text-muted">No agent: people only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
