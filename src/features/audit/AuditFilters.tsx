import { Download, Search, ShieldCheck } from 'lucide-react';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import { inputClass, Segmented, Toggle } from '../../ui/Controls';
import type { ActorFilter, AuditFilter, LevelFilter, ResultFilter } from './auditUtils';

export interface AuditFiltersProps {
  value: AuditFilter;
  onChange: (next: AuditFilter) => void;
  onSafeguardsOn: () => void;
  onDownload: () => void;
  shown: number;
  total: number;
}

const LEVELS: LevelFilter[] = ['all', '0', '1', '2', '3', '4'];

/** Filters in one row above the log: who, outcome, level, safeguards only, search, export. */
export function AuditFilters({ value, onChange, onSafeguardsOn, onDownload, shown, total }: AuditFiltersProps) {
  const set = (patch: Partial<AuditFilter>) => onChange({ ...value, ...patch });
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
      <Segmented<ActorFilter>
        size="sm"
        label="Who acted"
        value={value.actor}
        onChange={(actor) => set({ actor })}
        options={[
          { value: 'all', label: 'Everyone' },
          { value: 'person', label: 'People' },
          { value: 'agent', label: 'Agents' },
          { value: 'system', label: 'Rules' },
        ]}
      />
      <Segmented<ResultFilter>
        size="sm"
        label="Outcome"
        value={value.result}
        onChange={(result) => set({ result })}
        options={[
          { value: 'all', label: 'Any outcome' },
          { value: 'ok', label: 'Done' },
          { value: 'blocked', label: 'Blocked' },
          { value: 'pending', label: 'Waiting' },
        ]}
      />
      <label className="sr-only" htmlFor="audit-level">
        Approval level
      </label>
      <select
        id="audit-level"
        className="h-9 rounded-xl border border-line-2 bg-surface px-3 text-[13px] text-ink transition-colors focus:border-accent focus:outline-none"
        value={value.level}
        onChange={(e) => set({ level: e.target.value as LevelFilter })}
      >
        {LEVELS.map((l) => (
          <option key={l} value={l}>
            {l === 'all' ? 'Any level' : `L${l} only`}
          </option>
        ))}
      </select>
      <span className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface-2 px-2.5">
        <ShieldCheck size={15} className="text-good" aria-hidden="true" />
        <Toggle
          size="sm"
          tone="good"
          showLabel
          label="Safeguard evidence only"
          checked={value.controlOnly}
          onChange={(on) => {
            set({ controlOnly: on });
            if (on) onSafeguardsOn();
          }}
        />
      </span>
      <div className="relative min-w-45 flex-1">
        <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" aria-hidden="true" />
        <input type="search" className={cn(inputClass, 'h-9 pl-9')} placeholder="Search actions, keys, people…" value={value.query} onChange={(e) => set({ query: e.target.value })} aria-label="Search the black box" />
      </div>
      <span className="text-[12.5px] whitespace-nowrap text-muted">
        {shown} of {total}
      </span>
      <Button size="sm" variant="secondary" icon={<Download size={14} />} onClick={onDownload}>
        CSV
      </Button>
    </div>
  );
}
