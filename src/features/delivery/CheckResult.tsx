import { CHECK_NAME, checkLine, goalLine, percent } from '../../domain/deliveryCode';
import type { LiveCheck, LoadCheck, SmokeCheck } from '../../integrations/deliveryApi';
import { useExpert } from '../../store/hooks';
import { PillBadge, Stamp } from './bits';

function Steps({ c }: { c: SmokeCheck }) {
  return (
    <ul className="space-y-1.5" data-testid="smoke-steps">
      {c.result.steps.map((s) => (
        <li key={`${s.name}-${s.path}`} className="flex flex-wrap items-start gap-x-2 gap-y-1 text-[13px] text-ink-2">
          <PillBadge pill={s.passed ? { tone: 'good', word: 'Passed' } : { tone: 'bad', word: 'Failed' }} />
          <span className="min-w-0 flex-1 basis-[180px] break-words">{s.name} <span className="font-mono text-[12px] break-all text-muted">{s.path}</span>{s.problem ? <strong className="block text-bad-ink">{s.problem}</strong> : null}</span>
          <span className="text-[12px] text-muted tabular-nums">{s.status === null ? 'no answer' : s.status} · {s.ms} ms</span>
        </li>
      ))}
    </ul>
  );
}

function Numbers({ c }: { c: LoadCheck }) {
  const r = c.result;
  const facts: readonly [string, string][] = [
    ['Half answered within', `${Math.round(r.p50)} ms`], ['95 of 100 within', `${Math.round(r.p95)} ms`], ['Slowest', `${Math.round(r.max)} ms`], ['Failed', `${percent(r.errorRate)} (${r.failed} of ${r.requests})`], ['Calls a second', `${Number(r.perSecond.toFixed(1))}`],
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-2 text-[13px] sm:grid-cols-3 lg:grid-cols-5" data-testid="load-numbers">
        {facts.map(([k, v]) => <div key={k}><dt className="text-[12px] text-muted">{k}</dt><dd className="font-semibold text-ink tabular-nums">{v}</dd></div>)}
      </dl>
      {r.goal && <p className="mt-2 text-[12.5px] text-muted">{goalLine(r.goal)}</p>}
    </>
  );
}

/** One run: did it pass, why not, and the numbers behind it. Open when it failed, as that is when they are needed. */
export function CheckResult({ c }: { c: LiveCheck }) {
  const expert = useExpert();
  return (
    <li className="py-3" data-testid="live-check" data-kind={c.kind} data-passed={c.passed}>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <PillBadge pill={c.passed ? { tone: 'good', word: 'Passed' } : { tone: 'bad', word: 'Failed' }} />
        <span className="text-[14px] font-semibold text-ink">{CHECK_NAME[c.kind]}</span>
        <span className="min-w-0 text-[12.5px] break-all text-muted">{c.target} · {c.runBy ?? 'someone'} <Stamp at={c.at} /></span>
      </div>
      <p className="mt-1 text-[13.5px] break-words text-ink-2">{checkLine(c)}</p>
      {c.kind === 'load' && c.result.problems.length > 0 && <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-bad-ink">{c.result.problems.map((t) => <li key={t} className="break-words">{t}</li>)}</ul>}
      <details className="mt-1.5" open={expert || !c.passed}>
        <summary className="cursor-pointer text-[13px] font-semibold text-ink">{c.kind === 'smoke' ? 'Each step' : 'The numbers'}</summary>
        <div className="mt-2">{c.kind === 'smoke' ? <Steps c={c} /> : <Numbers c={c} />}</div>
      </details>
    </li>
  );
}
