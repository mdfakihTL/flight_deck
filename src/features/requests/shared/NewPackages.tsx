import { PackagePlus } from 'lucide-react';
import type { NewPackage } from '../../../domain/types';
import { cn } from '../../../ui/cn';

/** A card on Approvals has room for a few; all of them are in the case file. */
const ON_A_CARD = 3;

const heading = (adding: number, all: number): string => {
  if (adding === 0) return all === 1 ? 'The code needs a package that is not added' : 'The code needs packages that are not added';
  return `Approving adds ${adding} new package${adding === 1 ? '' : 's'}`;
};

/** What the change brings along from npm, right where the review is decided: the approval is the approval of these too. */
export function NewPackages({ packages, compact }: { packages: readonly NewPackage[]; compact?: boolean }) {
  if (packages.length === 0) return null;
  const shown = compact ? packages.slice(0, ON_A_CARD) : packages;
  const more = packages.length - shown.length;
  return (
    <section aria-label="New packages" className={cn('rounded-2xl border border-line bg-surface', compact ? 'px-3 py-2.5' : 'px-4 py-3.5')}>
      <h3 className="flex items-start gap-2 text-[13.5px] font-bold text-ink">
        <PackagePlus size={17} className="mt-px shrink-0 text-muted" aria-hidden="true" />
        {heading(packages.filter((p) => p.version !== null).length, packages.length)}
      </h3>
      <ul className="mt-2 space-y-2">
        {shown.map((p) => (
          <li key={p.name} className="text-[13px] text-ink-2">
            {p.version === null ? (
              <span className="font-mono font-bold break-all text-ink">{p.name}</span>
            ) : (
              <a href={`https://www.npmjs.com/package/${p.name}`} target="_blank" rel="noreferrer" className="font-mono font-bold break-all text-ink underline decoration-line-2 underline-offset-2">
                {p.name}
              </a>
            )}{' '}
            <span className={cn('font-mono', p.version === null && 'font-bold text-bad-ink')}>{p.version ?? 'not added'}</span>
            <span className="block break-words text-[12.5px] text-muted">{[p.why, p.runsAtInstall && 'Runs a command of its own when it is installed.'].filter(Boolean).join('. ').replace('..', '.')}</span>
          </li>
        ))}
      </ul>
      {more > 0 && <p className="mt-1.5 text-[12.5px] text-muted">And {more} more in the case file.</p>}
    </section>
  );
}
