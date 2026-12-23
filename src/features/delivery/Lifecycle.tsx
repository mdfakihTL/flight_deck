import { Check, Minus } from 'lucide-react';
import { stepNote, spent, whereTimeWent } from '../../domain/delivery';
import { fmtDayTime } from '../../domain/time';
import type { LifeStep } from '../../integrations/deliveryApi';
import { useExpert } from '../../store/hooks';
import { Card, CardHeader } from '../../ui/Card';
import { cn } from '../../ui/cn';

const COLOR: Readonly<Record<LifeStep['state'], string>> = { done: 'var(--good)', now: 'var(--accent)', next: 'var(--line-2)', skipped: 'var(--line-2)' };
const STATE_WORD: Readonly<Record<LifeStep['state'], string>> = { done: 'done', now: 'now', next: 'still to come', skipped: 'not needed' };

function Step({ s, n }: { s: LifeStep; n: number }) {
  const note = stepNote(s);
  return (
    <li className="min-w-0" aria-current={s.state === 'now' ? 'step' : undefined} data-testid="life-step" data-stage={s.stage} data-state={s.state} title={s.plain}>
      <span className={cn('block h-1.5 rounded-full', s.state === 'now' && 'animate-pulse-soft')} style={{ background: COLOR[s.state] }} aria-hidden="true" />
      <span className="mt-2 flex items-start gap-1.5">
        <span
          className={cn(
            'mt-px flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold',
            s.state === 'done' ? 'bg-good text-white' : s.state === 'now' ? 'bg-accent text-accent-ink' : 'bg-surface-3 text-muted',
          )}
          aria-hidden="true"
        >
          {s.state === 'done' ? <Check size={11} strokeWidth={3} /> : s.state === 'skipped' ? <Minus size={11} /> : n}
        </span>
        <span className="min-w-0">
          <span className={cn('block text-[13px] leading-tight font-semibold', s.state === 'next' || s.state === 'skipped' ? 'text-muted' : 'text-ink')}>{s.label}</span>
          <span className="sr-only">, {STATE_WORD[s.state]}</span>
          {note && <span className="block text-[12px] text-muted">{note}</span>}
        </span>
      </span>
    </li>
  );
}

const when = (ms: number | null): string => (ms === null ? '' : fmtDayTime(ms));

/** Expert view: every step with when it began and ended, how long it took and who moved it on. */
function StepTable({ steps }: { steps: readonly LifeStep[] }) {
  return (
    <div className="mt-5 overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[760px] text-left text-[13px]" data-testid="life-table">
        <thead className="bg-surface-2 text-[12px] text-muted">
          <tr>{['Step', 'Whose move', 'Began', 'Ended', 'Time spent', 'Visits', 'Moved on by'].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {steps.map((s) => (
            <tr key={s.stage} className={cn('border-t border-line align-top', s.state === 'now' && 'bg-accent-soft')}>
              <td className="px-3 py-1.5 font-semibold text-ink">{s.label}</td>
              <td className="px-3 py-1.5 text-ink-2">{s.who}</td>
              <td className="px-3 py-1.5 whitespace-nowrap text-ink-2">{when(s.entered)}</td>
              <td className="px-3 py-1.5 whitespace-nowrap text-ink-2">{s.state === 'now' ? 'Now' : when(s.left)}</td>
              <td className="px-3 py-1.5 whitespace-nowrap text-ink-2 tabular-nums">{s.entered === null || s.stage === 'done' ? '' : spent(s.ms)}</td>
              <td className="px-3 py-1.5 text-ink-2 tabular-nums">{s.visits || ''}</td>
              <td className="px-3 py-1.5 text-ink-2">{s.finishedBy ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The request's whole life, start to finish: what is done, what is now, what comes next, and how long each step took. */
export function Lifecycle({ steps }: { steps: readonly LifeStep[] }) {
  const expert = useExpert();
  const time = whereTimeWent(steps);
  const total = time.agents + time.people + time.build;
  return (
    <Card data-testid="lifecycle">
      <CardHeader
        title="Lifecycle"
        subtitle={total > 0 ? `${spent(time.agents)} with agents, ${spent(time.people)} waiting for people${time.build ? `, ${spent(time.build)} in build` : ''}.` : 'It has only just started.'}
      />
      <ol className="grid grid-cols-2 gap-x-2.5 gap-y-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {steps.map((s, i) => <Step key={s.stage} s={s} n={i + 1} />)}
      </ol>
      {expert && <StepTable steps={steps} />}
    </Card>
  );
}
