import { Columns3, Rows3, Search } from 'lucide-react';
import { DEPARTMENTS } from '../../../data/org';
import type { DeptId } from '../../../domain/types';
import { Segmented, inputClass } from '../../../ui/Controls';
import { cn } from '../../../ui/cn';
import { FILTER_LABELS, type BoardFilter, type FilterState } from './filters';

export type BoardView = 'board' | 'stages';

export interface FilterBarProps {
  state: FilterState;
  counts: Record<BoardFilter, number>;
  view: BoardView;
  onChange: (next: FilterState) => void;
  onView: (v: BoardView) => void;
}

const ORDER: BoardFilter[] = ['all', 'mine-to-do', 'mine', 'agents', 'done'];

/** One row of filters above the board: who, department, search, and the view. */
export function FilterBar({ state, counts, view, onChange, onView }: FilterBarProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Show requests">
        {ORDER.map((f) => {
          const active = state.filter === f;
          return (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange({ ...state, filter: f })}
              className={cn(
                'inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-[13px] font-semibold transition-colors',
                active ? 'border-[color-mix(in_srgb,var(--accent)_55%,transparent)] bg-accent-soft text-ink' : 'border-line bg-surface text-ink-2 hover:border-line-2',
              )}
            >
              {FILTER_LABELS[f]}
              <span className={cn('rounded-full px-1.5 text-[11px] tabular-nums', active ? 'bg-accent text-accent-ink' : 'bg-surface-3 text-ink-2')}>{counts[f]}</span>
            </button>
          );
        })}
      </div>
      <label className="ml-auto">
        <span className="sr-only">Department</span>
        <select className={cn(inputClass, 'h-9 w-auto py-0 pr-8')} value={state.dept} onChange={(e) => onChange({ ...state, dept: e.target.value as DeptId | 'all' })}>
          <option value="all">All departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      <label className="relative w-full sm:w-56">
        <span className="sr-only">Search requests</span>
        <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" aria-hidden="true" />
        <input className={cn(inputClass, 'h-9 py-0 pl-9')} placeholder="Search key, title, project" value={state.query} onChange={(e) => onChange({ ...state, query: e.target.value })} />
      </label>
      <Segmented<BoardView>
        label="View"
        value={view}
        onChange={onView}
        options={[
          { value: 'board', label: <><Rows3 size={14} aria-hidden="true" /> Board</>, title: 'Departures board' },
          { value: 'stages', label: <><Columns3 size={14} aria-hidden="true" /> By stage</>, title: 'Capture, Prepare, Decide, Do, Check' },
        ]}
      />
    </div>
  );
}
