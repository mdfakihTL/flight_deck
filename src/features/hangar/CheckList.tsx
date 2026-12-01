import { CheckCircle2, Circle, CircleAlert, TriangleAlert } from 'lucide-react';
import type { ChecklistItem } from './draft';
import { splitError } from './draft';

export function PreflightList({ items }: { items: ChecklistItem[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((i) => (
        <li key={i.id} className="flex items-center gap-2 text-[13px]">
          {i.done ? <CheckCircle2 size={15} className="shrink-0 text-good" /> : i.required ? <CircleAlert size={15} className="shrink-0 text-bad" /> : <Circle size={15} className="shrink-0 text-faint" />}
          <span className={i.done ? 'text-ink-2' : 'text-ink'}>{i.label}</span>
          {!i.required && <span className="text-[11.5px] text-faint">recommended</span>}
        </li>
      ))}
    </ul>
  );
}

/** Card problems as a plain list: field, then what to do. */
export function ProblemList({ errors, title = 'Fix these first' }: { errors: string[]; title?: string }) {
  return (
    <div role="alert" className="rounded-2xl border border-[color-mix(in_srgb,var(--bad)_40%,transparent)] bg-[color-mix(in_srgb,var(--bad)_6%,var(--surface))] p-4">
      <div className="mb-2 flex items-center gap-2 text-[13px] font-bold text-bad-ink">
        <CircleAlert size={15} /> {title} · {errors.length}
      </div>
      <ul className="space-y-1.5">
        {errors.map((e) => {
          const { field, message } = splitError(e);
          return (
            <li key={e} className="text-[13px] text-ink-2">
              <span className="font-semibold text-ink">{field}:</span> {message}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function WarningList({ warnings }: { warnings: string[] }) {
  if (!warnings.length) return null;
  return (
    <div className="rounded-2xl border border-[color-mix(in_srgb,var(--warn)_45%,transparent)] bg-[color-mix(in_srgb,var(--warn)_9%,var(--surface))] p-4">
      <div className="mb-2 flex items-center gap-2 text-[13px] font-bold text-warn-ink">
        <TriangleAlert size={15} /> Good to know · {warnings.length}
      </div>
      <ul className="space-y-1 text-[13px] text-ink-2">
        {warnings.map((w) => (
          <li key={w}>{w}</li>
        ))}
      </ul>
    </div>
  );
}
