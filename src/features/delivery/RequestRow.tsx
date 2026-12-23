import { Link } from 'react-router-dom';
import { liveRequestPath, pillOf, progressOf, stepLine, waitingLine } from '../../domain/delivery';
import type { RequestCard } from '../../integrations/deliveryApi';
import { useExpert } from '../../store/hooks';
import { ProgressBar } from '../../ui/Meters';
import { PillBadge, Stamp } from './bits';

/** One request in a list: its name, what it waits for and how far it is. Expert view adds who, when and the Jira key. */
export function RequestRow({ r }: { r: RequestCard }) {
  const expert = useExpert();
  const progress = progressOf(r);
  return (
    <li>
      <Link to={liveRequestPath(r.id)} className="block rounded-xl px-3 py-3.5 transition-colors hover:bg-surface-2" data-testid="live-row" data-id={r.id} data-stage={r.stage}>
        <span className="flex items-start gap-3">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold break-words text-ink">{r.title}</span>
            <span className="mt-0.5 block text-[13px] text-muted">{waitingLine(r)}</span>
          </span>
          <PillBadge pill={pillOf(r)} />
        </span>
        {r.stage !== 'cancelled' && <ProgressBar className="mt-2.5" value={progress} height={5} label={`${r.title}: ${Math.round(progress * 100)}% of the way`} />}
        <span className="mt-1.5 flex flex-wrap gap-x-2 text-[12px] text-faint">
          <span className="font-mono">{r.id}</span>
          <span>· {stepLine(r)}</span>
          {expert && <span>· asked by {r.mine ? 'you' : r.askedBy}{r.origin === 'jira' ? ' in Jira' : ''}</span>}
          {r.jira && <span className="font-mono">· {r.jira.key}</span>}
          <span>· updated <Stamp at={r.updatedAt} /></span>
        </span>
      </Link>
    </li>
  );
}
