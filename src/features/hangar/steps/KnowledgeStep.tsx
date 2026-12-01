import { Check, Lock, Network } from 'lucide-react';
import { WallNotice } from '../../../components/RoleHints';
import { NODE_TYPE_ORDER, NODE_TYPES } from '../../../domain/graph/meta';
import { cn } from '../../../ui/cn';
import { LANE_HIDDEN, PACK_DOCS } from '../packRules';
import type { StepProps } from './types';

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

function ItemButton({ label, plain, on, locked, onClick }: { label: string; plain: string; on: boolean; locked?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-disabled={locked}
      onClick={() => !locked && onClick()}
      className={cn(
        'flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors',
        on ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-2',
        locked && 'cursor-not-allowed border-dashed bg-surface-2 hover:border-line',
      )}
    >
      <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-line-2')}>
        {on && <Check size={12} strokeWidth={3} />}
        {locked && <Lock size={11} className="text-wall" />}
      </span>
      <span className="min-w-0">
        <span className="block text-[13.5px] font-semibold text-ink">{label}</span>
        <span className={cn('block text-[12px]', locked ? 'text-bad-ink' : 'text-muted')}>{plain}</span>
      </span>
    </button>
  );
}

export function KnowledgeStep({ draft, update }: StepProps) {
  return (
    <div className="space-y-5">
      <WallNotice reason={LANE_HIDDEN[draft.lane]} />
      <section>
        <h3 className="mb-2 text-[12px] font-bold uppercase tracking-widest text-faint">Documents and knowledge</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {PACK_DOCS.map((item) => {
            const locked = item.lockedFor?.lanes.includes(draft.lane) ?? false;
            return (
              <ItemButton
                key={item.id}
                label={item.id}
                plain={locked ? item.lockedFor?.reason ?? item.plain : item.plain}
                on={draft.contextPack.includes(item.id) && !locked}
                locked={locked}
                onClick={() => update((d) => ({ ...d, contextPack: toggle(d.contextPack, item.id) }))}
              />
            );
          })}
        </div>
      </section>
      <section>
        <h3 className="mb-1 flex items-center gap-2 text-[12px] font-bold uppercase tracking-widest text-faint">
          <Network size={13} /> Parts of the project graph
        </h3>
        <p className="mb-2 text-[12.5px] text-muted">Every fact comes with its source and the graph commit. AI-proposed facts are marked “proposed”, never treated as true.</p>
        <div className="flex flex-wrap gap-1.5">
          {NODE_TYPE_ORDER.map((t) => {
            const id = `Graph: ${t}`;
            const on = draft.contextPack.includes(id);
            return (
              <button
                key={t}
                type="button"
                role="checkbox"
                aria-checked={on}
                title={NODE_TYPES[t].plain}
                onClick={() => update((d) => ({ ...d, contextPack: toggle(d.contextPack, id) }))}
                className={cn('rounded-full border px-3 py-1 text-[12.5px] font-semibold transition-colors', on ? 'border-accent bg-accent text-accent-ink' : 'border-line-2 bg-surface text-ink-2 hover:border-accent')}
              >
                {t}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
