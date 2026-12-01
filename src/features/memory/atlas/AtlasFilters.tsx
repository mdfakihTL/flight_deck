import { BrickWall, Search, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { NODE_TYPE_ORDER } from '../../../domain/graph/meta';
import type { KgNodeType, KgStatus } from '../../../domain/graph/types';
import { useExpert } from '../../../store/hooks';
import { cn } from '../../../ui/cn';
import { Segmented } from '../../../ui/Controls';
import { type Family, FAMILY_COLOR, FAMILY_HINT, FAMILY_LABEL, FAMILY_ORDER, familyOf } from './nodeStyle';

export type ProjectFilter = 'all' | 'crm_portal' | 'lms_portal' | 'fees_api';

export interface AtlasFilterState {
  project: ProjectFilter;
  statuses: ReadonlySet<KgStatus>;
  families: ReadonlySet<Family>;
  /** Fine-grained types (Expert). Empty = every type of the selected families. */
  types: ReadonlySet<KgNodeType>;
  search: string;
}

export const DEFAULT_FILTERS: AtlasFilterState = {
  project: 'all',
  statuses: new Set<KgStatus>(['fact', 'inferred', 'proposed']),
  families: new Set<Family>(FAMILY_ORDER),
  types: new Set<KgNodeType>(),
  search: '',
};

function toggle<T>(set: ReadonlySet<T>, v: T): Set<T> {
  const next = new Set(set);
  if (next.has(v)) next.delete(v);
  else next.add(v);
  return next;
}

function Chip({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: ReactNode; title?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title}
      onClick={onClick}
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-semibold transition-colors',
        on ? 'border-line-2 bg-surface text-ink shadow-card' : 'border-dashed border-line-2 bg-transparent text-faint line-through decoration-1',
      )}
    >
      {children}
    </button>
  );
}

const STATUS_SAMPLE: Record<KgStatus, string | undefined> = { fact: undefined, inferred: '5 3', proposed: '1.5 3.5' };

export function StatusLine({ status }: { status: KgStatus }) {
  return (
    <svg width="22" height="8" aria-hidden="true">
      <line x1="1" y1="4" x2="21" y2="4" stroke="var(--ink-2)" strokeWidth="2" strokeDasharray={STATUS_SAMPLE[status]} strokeLinecap="round" />
    </svg>
  );
}

export interface AtlasFiltersProps {
  value: AtlasFilterState;
  onChange: (v: AtlasFilterState) => void;
  matches: number | null;
}

export function AtlasFilters({ value, onChange, matches }: AtlasFiltersProps) {
  const expert = useExpert();
  const set = (patch: Partial<AtlasFilterState>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented<ProjectFilter>
          size="sm"
          label="Project"
          value={value.project}
          onChange={(project) => set({ project })}
          options={[
            { value: 'all', label: 'All projects' },
            { value: 'crm_portal', label: 'crm_portal' },
            { value: 'lms_portal', label: 'lms_portal' },
            { value: 'fees_api', label: 'fees_api' },
          ]}
        />
        <label className="relative ml-auto min-w-50 flex-1 sm:max-w-70">
          <span className="sr-only">Search the graph</span>
          <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-faint" aria-hidden="true" />
          <input
            value={value.search}
            onChange={(e) => set({ search: e.target.value })}
            placeholder="Search: due_at, reminder, fee…"
            className="h-8 w-full rounded-lg border border-line-2 bg-surface pr-8 pl-8 text-[13px] text-ink placeholder:text-faint focus:border-accent focus:outline-none"
          />
          {value.search && (
            <button type="button" aria-label="Clear search" onClick={() => set({ search: '' })} className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-muted hover:text-ink">
              <X size={13} />
            </button>
          )}
        </label>
        {matches !== null && <span className="text-[12px] font-semibold text-ink-2">{matches} match{matches === 1 ? '' : 'es'}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {FAMILY_ORDER.map((f) => (
          <Chip key={f} on={value.families.has(f)} title={FAMILY_HINT[f]} onClick={() => set({ families: toggle(value.families, f) })}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: FAMILY_COLOR[f] }} aria-hidden="true" />
            {FAMILY_LABEL[f]}
          </Chip>
        ))}
        <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
        {(['fact', 'inferred', 'proposed'] as KgStatus[]).map((s) => (
          <Chip key={s} on={value.statuses.has(s)} onClick={() => set({ statuses: toggle(value.statuses, s) })}>
            <StatusLine status={s} />
            {s}
          </Chip>
        ))}
      </div>
      {expert && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-faint">Types</span>
          {NODE_TYPE_ORDER.map((t) => (
            <Chip key={t} on={value.types.size === 0 || value.types.has(t)} onClick={() => set({ types: toggle(value.types.size === 0 ? new Set(NODE_TYPE_ORDER) : value.types, t) })}>
              <span className="h-2 w-2 rounded-full" style={{ background: FAMILY_COLOR[familyOf(t)] }} aria-hidden="true" />
              {t}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}

export function AtlasLegend({ walled }: { walled: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-muted">
      <span className="flex items-center gap-1.5">
        <svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5.5" fill="none" stroke="var(--business)" strokeWidth="1.8" /></svg>
        Code
      </span>
      <span className="flex items-center gap-1.5">
        <svg width="14" height="14" aria-hidden="true"><rect x="1.5" y="1.5" width="11" height="11" rx="3" fill="none" stroke="var(--test)" strokeWidth="1.8" /></svg>
        Database
      </span>
      <span className="flex items-center gap-1.5">
        <svg width="14" height="14" aria-hidden="true"><polygon points="7,0.8 13.2,7 7,13.2 0.8,7" fill="none" stroke="var(--memory)" strokeWidth="1.8" /></svg>
        AI meaning
      </span>
      <span className="flex items-center gap-1.5">
        <svg width="14" height="14" aria-hidden="true"><rect x="2.5" y="0.8" width="9" height="12.4" rx="2" fill="none" stroke="var(--platform)" strokeWidth="1.8" /></svg>
        Document
      </span>
      <span className="flex items-center gap-1.5">
        <StatusLine status="fact" /> fact
      </span>
      <span className="flex items-center gap-1.5">
        <StatusLine status="inferred" /> inferred
      </span>
      <span className="flex items-center gap-1.5">
        <StatusLine status="proposed" /> proposed
      </span>
      {walled && (
        <span className="flex items-center gap-1.5">
          <BrickWall size={13} className="text-wall" aria-hidden="true" /> hidden from your role
        </span>
      )}
    </div>
  );
}
