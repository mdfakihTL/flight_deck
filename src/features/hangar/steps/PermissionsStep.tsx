import { Check, KeyRound, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LevelBadge } from '../../../components/badges';
import { COMMANDS } from '../../../data/commands';
import { LEVELS, scoreCatalogCommand } from '../../../domain/levels';
import type { Level } from '../../../domain/types';
import { Badge } from '../../../ui/Badge';
import { Segmented } from '../../../ui/Controls';
import { cn } from '../../../ui/cn';
import { riskiest } from '../draft';
import type { StepProps } from './types';

type Filter = 'all' | `${Level}`;

const ROWS = COMMANDS.map((c) => ({ cmd: c, level: scoreCatalogCommand(c).level }));

export function PermissionsStep({ draft, update }: StepProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const rows = useMemo(() => ROWS.filter((r) => filter === 'all' || String(r.level) === filter), [filter]);
  const risk = riskiest(draft.commands);
  const toggle = (id: string) => update((d) => ({ ...d, commands: d.commands.includes(id) ? d.commands.filter((x) => x !== id) : [...d.commands, id] }));
  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
          <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.08em] text-faint">
            <KeyRound size={13} /> Riskiest command it may ask for
          </div>
          {risk ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <LevelBadge level={risk.level} showName />
              <span className="text-[13.5px] font-semibold text-ink">{risk.label}</span>
            </div>
          ) : (
            <p className="mt-1.5 text-[13.5px] text-ink-2">None picked: it can only read.</p>
          )}
          {risk && <p className="mt-1 text-[12.5px] text-muted">Who says yes: {LEVELS[risk.level].who}</p>}
        </div>
        <div className="flex items-start gap-2.5 rounded-2xl border border-[color-mix(in_srgb,var(--l3)_45%,transparent)] bg-[color-mix(in_srgb,var(--l3)_8%,transparent)] p-3.5 text-[13px] text-ink">
          <ShieldAlert size={16} className="mt-0.5 shrink-0 text-warn-ink" />
          <span>
            <b>L3 and L4 always ask the manager or the owner</b>, however trusted the agent becomes. Trust never lowers a level. Anything not on this list is blocked and goes to L3.
          </span>
        </div>
      </div>

      <Segmented<Filter>
        size="sm"
        label="Filter by level"
        value={filter}
        onChange={setFilter}
        options={[{ value: 'all', label: 'All' }, ...([0, 1, 2, 3, 4] as const).map((l) => ({ value: `${l}` as Filter, label: `L${l}` }))]}
      />

      <ul className="grid gap-2 xl:grid-cols-2">
        {rows.map(({ cmd, level }) => {
          const on = draft.commands.includes(cmd.id);
          return (
            <li key={cmd.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(cmd.id)}
                className={cn('flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-colors', on ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-2')}
              >
                <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-line-2')}>
                  {on && <Check size={12} strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13.5px] font-bold text-ink">{cmd.label}</span>
                    {cmd.slash && <span className="font-mono text-[11.5px] text-muted">{cmd.slash}</span>}
                  </span>
                  <span className="block text-[12.5px] text-muted">{cmd.plain}</span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <LevelBadge level={level} showName />
                    {cmd.switchable && <Badge tone="good">Can be switched on in advance</Badge>}
                    {cmd.ownerList && <Badge tone="bad">Owner list</Badge>}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
