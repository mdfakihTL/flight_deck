import { AlertTriangle, CheckCircle2, HelpCircle, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { hasFindings, NOT_RUN, openFirst, OUTCOME_WORD, requirementName, SEVERITY_WORD, testsLine, verdictOf, worstFirst } from '../../domain/deliveryCode';
import type { CodeFindings, LiveCode, LiveStory } from '../../integrations/deliveryApi';
import { useExpert } from '../../store/hooks';
import { cn } from '../../ui/cn';
import { PillBadge } from './bits';

const LOOK: Readonly<Record<NonNullable<LiveCode['verdict']>, { icon: ReactNode; className: string }>> = {
  pass: { icon: <CheckCircle2 size={16} className="text-good-ink" />, className: 'bg-[color-mix(in_srgb,var(--good)_10%,transparent)]' },
  fail: { icon: <AlertTriangle size={16} className="text-bad-ink" />, className: 'bg-[color-mix(in_srgb,var(--bad)_10%,transparent)]' },
  unsure: { icon: <HelpCircle size={16} className="text-warn-ink" />, className: 'bg-[color-mix(in_srgb,var(--warn)_12%,transparent)]' },
};

/** What the Testing agent made of this version, in one or two sentences. It always says that nothing was run. */
export function Verdict({ c }: { c: LiveCode }) {
  const said = verdictOf(c);
  if (!said || c.verdict === null) return null;
  const serious = c.inside?.findings?.security.filter((s) => s.severity === 'critical' || s.severity === 'high').length ?? 0;
  const { icon, className } = LOOK[c.verdict];
  return (
    <div className={cn('flex gap-2.5 rounded-xl px-3.5 py-2.5 text-[13.5px] text-ink-2', className)} data-testid="code-verdict" data-verdict={c.verdict}>
      <span className="mt-0.5 shrink-0" aria-hidden="true">{icon}</span>
      <div className="min-w-0">
        <p><strong className="text-ink">{said.word}</strong> {NOT_RUN}</p>
        {c.tests && <p className="mt-0.5">{testsLine(c.tests)}</p>}
        {serious > 0 && <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-bad-ink"><ShieldAlert size={14} aria-hidden="true" /> {serious} serious security {serious === 1 ? 'finding' : 'findings'}.</p>}
      </div>
    </div>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <div>
    <h6 className="text-[12px] font-bold text-muted">{title}</h6>
    <ul className="mt-1 space-y-2">{children}</ul>
  </div>
);

function Lists({ f, story }: { f: CodeFindings; story: LiveStory }) {
  return (
    <div className="space-y-3 text-[13px] text-ink-2">
      {f.summary && <p className="break-words">{f.summary}</p>}
      {f.requirements.length > 0 && (
        <Part title="Requirement by requirement">
          {openFirst(f.requirements).map((x) => (
            <li key={x.id} className="flex flex-wrap items-start gap-x-2 gap-y-1" data-testid="code-requirement" data-verdict={x.verdict}>
              <PillBadge pill={OUTCOME_WORD[x.verdict]} />
              <span className="min-w-0 flex-1 basis-[200px] break-words"><strong className="text-ink">{requirementName(x.id, story)}</strong>{x.why ? `. ${x.why}` : ''}</span>
            </li>
          ))}
        </Part>
      )}
      {f.security.length > 0 && (
        <Part title="Security">
          {worstFirst(f.security).map((x) => (
            <li key={`${x.file}-${x.problem}`} data-testid="code-security" data-severity={x.severity}>
              <span className="flex flex-wrap items-start gap-x-2 gap-y-1"><PillBadge pill={SEVERITY_WORD[x.severity]} /><span className="min-w-0 flex-1 basis-[200px] break-words">{x.problem}{x.fix ? ` Fix: ${x.fix}` : ''}</span></span>
              {x.quote && <code className="mt-1 block overflow-x-auto rounded-lg bg-surface-2 px-2 py-1 font-mono text-[12px] whitespace-pre text-ink">{x.quote}</code>}
              {x.file && <span className="font-mono text-[12px] break-all text-muted">{x.file}</span>}
            </li>
          ))}
        </Part>
      )}
      {f.unasked.length > 0 && <Part title="Not asked for">{f.unasked.map((x) => <li key={`${x.file}-${x.what}`} className="break-words">{x.what}{x.file ? <span className="font-mono text-[12px] break-all text-muted"> {x.file}</span> : null}</li>)}</Part>}
    </div>
  );
}

/** Everything the Testing agent wrote down. Simple view keeps it behind one line; it is open when something is wrong. */
export function Findings({ c, story }: { c: LiveCode; story: LiveStory }) {
  const expert = useExpert();
  const f = c.inside?.findings;
  if (!hasFindings(f)) return null;
  return (
    <details open={expert || c.verdict === 'fail'} data-testid="code-findings">
      <summary className="cursor-pointer text-[13px] font-semibold text-ink">What the Testing agent found</summary>
      <div className="mt-2"><Lists f={f} story={story} /></div>
    </details>
  );
}
