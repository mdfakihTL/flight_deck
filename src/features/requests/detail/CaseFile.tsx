import { Activity, ArrowDownUp, BookOpen } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CaseMessage, RequestItem } from '../../../domain/types';
import { useNames } from '../../../store/hooks';
import { Card, CardHeader } from '../../../ui/Card';
import { Segmented } from '../../../ui/Controls';
import { cn } from '../../../ui/cn';
import { MessageItem } from './MessageItem';
import { GROUPS, type MsgGroup } from './msgStyles';

type Order = 'story' | 'latest';

type Row = { kind: 'msg'; m: CaseMessage } | { kind: 'beats'; id: string; list: CaseMessage[] };

/** Consecutive heartbeats fold into one expandable line so the story stays readable. */
function fold(messages: CaseMessage[]): Row[] {
  const out: Row[] = [];
  for (const m of messages) {
    const last = out[out.length - 1];
    if (m.type === 'WORKING') {
      if (last?.kind === 'beats') last.list.push(m);
      else out.push({ kind: 'beats', id: m.id, list: [m] });
    } else out.push({ kind: 'msg', m });
  }
  return out;
}

function Beats({ list, names }: { list: CaseMessage[]; names: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  if (open) return <>{list.map((m) => <MessageItem key={m.id} message={m} names={names} />)}</>;
  return (
    <li className="relative flex gap-3 pb-4">
      <span className="absolute top-8 bottom-0 left-3.75 w-px bg-line" aria-hidden="true" />
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-3 text-muted">
        <Activity size={13} aria-hidden="true" />
      </span>
      <button type="button" onClick={() => setOpen(true)} className="text-left text-[12.5px] font-semibold text-muted hover:text-ink">
        {list.length} heartbeat{list.length > 1 ? 's' : ''} from {names[list[0].from] ?? list[0].from}: still working (show)
      </button>
    </li>
  );
}

/** The case file: every message about this request, from the first word to the release. */
export function CaseFile({ request }: { request: RequestItem }) {
  const names = useNames();
  const [group, setGroup] = useState<MsgGroup>('all');
  const [order, setOrder] = useState<Order>('story');
  const rows = useMemo(() => {
    const g = GROUPS.find((x) => x.id === group);
    const list = group === 'all' || !g ? request.messages : request.messages.filter((m) => g.types.includes(m.type));
    const folded = fold(list);
    return order === 'latest' ? folded.slice().reverse() : folded;
  }, [request.messages, group, order]);
  return (
    <Card className="mb-4">
      <CardHeader
        icon={<BookOpen size={17} />}
        eyebrow={`Case file · ${request.messages.length} messages`}
        title="Everything said and done, on the record"
        subtitle="Agents never talk to each other directly. Every hand-off goes through Flight Control and is read back before anyone acts."
        actions={
          <Segmented<Order>
            size="sm"
            label="Order"
            value={order}
            onChange={setOrder}
            options={[
              { value: 'story', label: 'Story order' },
              { value: 'latest', label: <><ArrowDownUp size={12} aria-hidden="true" /> Latest first</> },
            ]}
          />
        }
      />
      <div className="mb-4 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Show messages">
        {GROUPS.map((g) => {
          const n = g.id === 'all' ? request.messages.length : request.messages.filter((m) => g.types.includes(m.type)).length;
          return (
            <button
              key={g.id}
              type="button"
              role="radio"
              aria-checked={group === g.id}
              onClick={() => setGroup(g.id)}
              className={cn('rounded-full border px-2.5 py-1 text-[12px] font-semibold transition-colors', group === g.id ? 'border-[color-mix(in_srgb,var(--accent)_55%,transparent)] bg-accent-soft text-ink' : 'border-line text-ink-2 hover:border-line-2')}
            >
              {g.label} <span className="text-muted">{n}</span>
            </button>
          );
        })}
      </div>
      <ol className="max-h-160 overflow-y-auto pr-1">
        {rows.map((r) => (r.kind === 'msg' ? <MessageItem key={r.m.id} message={r.m} names={names} /> : <Beats key={r.id} list={r.list} names={names} />))}
      </ol>
      {rows.length === 0 && <p className="text-sm text-muted">No messages of this kind yet.</p>}
    </Card>
  );
}
