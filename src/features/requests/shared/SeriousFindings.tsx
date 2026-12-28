import { ShieldAlert } from 'lucide-react';
import type { SeriousFinding } from '../../../domain/types';
import { cn } from '../../../ui/cn';

const WORD: Record<SeriousFinding['severity'], string> = { critical: 'Critical', high: 'High' };
/** A card on Approvals has room for a few; the rest is in the scan summary. */
const ON_A_CARD = 2;

/** What the security reading and the look at new packages warn about, right where the review is decided. */
export function SeriousFindings({ findings, compact }: { findings: readonly SeriousFinding[]; compact?: boolean }) {
  if (findings.length === 0) return null;
  const shown = compact ? findings.slice(0, ON_A_CARD) : findings;
  const more = findings.length - shown.length;
  return (
    <section
      aria-label="Serious findings"
      className={cn('rounded-2xl border border-[color-mix(in_srgb,var(--bad)_45%,transparent)] bg-[color-mix(in_srgb,var(--bad)_7%,var(--surface))]', compact ? 'px-3 py-2.5' : 'px-4 py-3.5')}
    >
      <h3 className="flex items-start gap-2 text-[13.5px] font-bold text-bad-ink">
        <ShieldAlert size={17} className="mt-px shrink-0" aria-hidden="true" />
        {findings.length === 1 ? '1 serious finding is not fixed' : `${findings.length} serious findings are not fixed`}
      </h3>
      <ul className="mt-2 space-y-2">
        {shown.map((f, n) => (
          <li key={`${n}-${f.file}`} className="text-[13px] text-ink-2">
            <span className="font-bold text-ink">{WORD[f.severity]}:</span> <span className="break-words">{f.problem}</span>
            <span className="block font-mono text-[11.5px] break-all text-muted">{f.file}</span>
          </li>
        ))}
      </ul>
      {more > 0 && <p className="mt-1.5 text-[12.5px] text-muted">And {more} more in the scan summary.</p>}
      <p className="mt-2 text-[12.5px] text-ink-2">Request changes to have {findings.length === 1 ? 'it' : 'them'} fixed. Approving it as it is needs a reason, and the reason is kept.</p>
    </section>
  );
}
