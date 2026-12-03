import { Check } from 'lucide-react';
import { STEPS } from '../../../domain/pipeline';
import type { RequestItem } from '../../../domain/types';
import { Card, CardHeader } from '../../../ui/Card';
import { cn } from '../../../ui/cn';
import { isClosed, stepIndex } from '../shared/requestHelpers';

/** Simple view: five milestones instead of fifteen steps. The last step index each one covers. */
const MILESTONES: { label: string; plain: string; upTo: number }[] = [
  { label: 'Asked', plain: 'Your words are in', upTo: 1 },
  { label: 'Planned', plain: 'Written up and approved', upTo: 5 },
  { label: 'Built', plain: 'Built and code-checked', upTo: 9 },
  { label: 'Tested', plain: 'Checked by QA and by you', upTo: 11 },
  { label: 'Live', plain: 'Released and watched', upTo: STEPS.length - 1 },
];

export function SimpleJourney({ request, onShowAll }: { request: RequestItem; onShowAll: () => void }) {
  const current = stepIndex(request.stepId);
  const closed = isClosed(request);
  const at = closed ? MILESTONES.length : MILESTONES.findIndex((m) => current <= m.upTo);
  return (
    <Card className="mb-4">
      <CardHeader
        eyebrow="How far it has got"
        title={closed ? 'Done' : `${MILESTONES[at]?.label ?? 'Live'} · ${STEPS[current]?.label}`}
        subtitle={closed ? 'Finished. Everyone involved was told.' : `Stage ${at + 1} of ${MILESTONES.length}. Agents work day and night; people say yes at the important points.`}
        actions={
          <button type="button" onClick={onShowAll} className="rounded-md px-2 py-1 text-[12.5px] font-semibold text-accent hover:bg-accent-soft">
            Show all {STEPS.length} steps
          </button>
        }
      />
      <ol className="grid grid-cols-5 gap-1" aria-label="Milestones">
        {MILESTONES.map((m, i) => {
          const done = i < at;
          const now = i === at;
          return (
            <li key={m.label} className="flex flex-col items-center text-center" aria-current={now ? 'step' : undefined}>
              <div className="relative flex w-full items-center justify-center">
                {i > 0 && <span className={cn('absolute right-1/2 h-1 w-full rounded-full', i <= at ? 'bg-good' : 'bg-line-2')} aria-hidden="true" />}
                <span
                  className={cn(
                    'relative z-1 flex h-9 w-9 items-center justify-center rounded-full border-2 text-[13px] font-bold',
                    done ? 'border-good bg-good text-white' : now ? 'animate-pulse-soft border-accent bg-accent-soft text-ink' : 'border-line-2 bg-surface text-faint',
                  )}
                >
                  {done ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : i + 1}
                </span>
              </div>
              <span className={cn('mt-1.5 text-[13px] font-bold', done || now ? 'text-ink' : 'text-faint')}>{m.label}</span>
              <span className="hidden text-[11.5px] text-muted sm:block">{m.plain}</span>
              {now && <span className="mt-0.5 rounded-full bg-accent-soft px-1.5 text-[10.5px] font-bold text-ink">now</span>}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
