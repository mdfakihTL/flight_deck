import { Archive, FileText, Link2, Plane, Trello } from 'lucide-react';
import type { Era, RequestItem } from '../../../domain/types';
import { cn } from '../../../ui/cn';
import { Tip } from '../../../ui/Layout';
import { keyChips, type KeyChip } from './requestHelpers';

const ICON: Record<KeyChip['kind'], typeof FileText> = {
  tdrf: FileText,
  jira: Trello,
  story: Link2,
  legacy: Archive,
  native: Plane,
};

/** TDRF + JIRA keys with a "synced" dot while those tools are in use; FlightDeck keys once native. */
export function KeyChips({ request, era, size = 'sm', limit }: { request: Pick<RequestItem, 'key' | 'jiraKeys' | 'legacyKey'>; era: Era; size?: 'sm' | 'md'; limit?: number }) {
  const chips = keyChips(request, era);
  const shown = limit ? chips.slice(0, limit) : chips;
  const hidden = chips.length - shown.length;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {shown.map((c) => {
        const I = ICON[c.kind];
        const synced = c.kind === 'tdrf' || c.kind === 'jira';
        return (
          <Tip key={c.label} text={c.title}>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-md border border-line bg-surface-2 font-mono font-semibold text-ink',
                size === 'sm' ? 'h-6 px-1.5 text-[11.5px]' : 'h-7 px-2 text-[12.5px]',
                c.kind === 'legacy' && 'border-dashed text-muted',
              )}
            >
              <I size={size === 'sm' ? 11 : 13} className="text-muted" aria-hidden="true" />
              {c.label}
              {synced && <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-good" aria-label="synced" />}
            </span>
          </Tip>
        );
      })}
      {hidden > 0 && <span className="text-[11.5px] font-semibold text-muted">+{hidden}</span>}
    </span>
  );
}
