import { CheckCircle2, CircleHelp, CircleX, ExternalLink, Loader2 } from 'lucide-react';
import type { BuildResult, BuildState } from '../../../domain/types';
import { cn } from '../../../ui/cn';

interface Look {
  icon: typeof CheckCircle2;
  title: string;
  /** What the person can do about it. */
  hint: string;
  box: string;
  text: string;
}
const LOOK: Readonly<Record<BuildResult['state'], Look>> = {
  failed: {
    icon: CircleX, title: 'This change does not build', hint: 'Request changes and paste the error from the build log, so it can be fixed. Approving it as it is needs a reason.',
    box: 'border-[color-mix(in_srgb,var(--bad)_45%,transparent)] bg-[color-mix(in_srgb,var(--bad)_7%,var(--surface))]', text: 'text-bad-ink',
  },
  running: { icon: Loader2, title: 'The build is still running', hint: 'It takes a minute or two. Approving it before that needs a reason.', box: 'border-line bg-surface', text: 'text-ink' },
  unknown: { icon: CircleHelp, title: 'Nobody can say here whether this change builds', hint: '', box: 'border-line bg-surface', text: 'text-ink' },
  passed: { icon: CheckCircle2, title: 'This change builds', hint: '', box: 'border-line bg-surface', text: 'text-ink' },
};
/** FlightDeck’s own run of the code: installed, its database set up, tested, built and started. */
const OWN_RUN = 'FlightDeck run';
const RUN_FAILED: Look = {
  ...LOOK.failed, title: 'This change goes wrong when it is run',
  hint: `Open the log of ${OWN_RUN} to see which step failed, then request changes and paste the error. Approving it as it is needs a reason.`,
};
const lookOf = (build: BuildResult): Look => {
  const failed = build.checks.filter((c) => c.state === 'failed');
  return build.state === 'failed' && failed.length > 0 && failed.every((c) => c.name.startsWith(OWN_RUN)) ? RUN_FAILED : LOOK[build.state];
};
const WORD: Readonly<Record<BuildState, string>> = { failed: 'failed', running: 'running', passed: 'passed' };

/** Whether the change builds, by the repository's own checks, right where the review is decided. */
export function BuildStrip({ build, compact }: { build: BuildResult; compact?: boolean }) {
  const { icon: Icon, title, hint, box, text } = lookOf(build);
  return (
    <section aria-label="Build result" className={cn('rounded-2xl border', box, compact ? 'px-3 py-2.5' : 'px-4 py-3.5')}>
      <h3 className={cn('flex items-start gap-2 text-[13.5px] font-bold', text)}>
        <Icon size={17} className={cn('mt-px shrink-0', build.state === 'running' && 'animate-spin', build.state === 'passed' && 'text-good')} aria-hidden="true" />
        {title}
      </h3>
      {build.checks.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-2">
          {build.checks.map((c, n) => (
            <li key={`${n}-${c.name}`}>
              {c.url ? (
                <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-ink underline decoration-line-2 underline-offset-2">
                  {c.name}
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              ) : (
                <span className="font-semibold text-ink">{c.name}</span>
              )}{' '}
              {WORD[c.state]}
            </li>
          ))}
        </ul>
      )}
      {hint && <p className="mt-1.5 text-[12.5px] text-ink-2">{hint}</p>}
      {build.unread && <p className="mt-1.5 text-[12.5px] text-ink-2">FlightDeck may not read the results of GitHub Actions here, so look at those yourself.</p>}
    </section>
  );
}
