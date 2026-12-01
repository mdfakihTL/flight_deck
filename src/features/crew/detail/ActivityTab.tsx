import { MessagesSquare } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { CaseMessage, MsgType } from '../../../domain/types';
import { useExpert } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { Badge, type Tone } from '../../../ui/Badge';
import { Card } from '../../../ui/Card';
import { EmptyState, TimeAgo } from '../../../ui/Layout';

const TYPE_TONE: Partial<Record<MsgType, Tone>> = {
  HANDOFF: 'accent',
  READBACK: 'accent',
  CONFIRM: 'good',
  DONE: 'good',
  UNABLE: 'warn',
  WORKING: 'neutral',
  ESCALATE: 'bad',
  HOLD: 'warn',
};

interface Row {
  msg: CaseMessage;
  requestId: string;
  key: string;
  title: string;
}

/** Everything this agent said in any case file, newest first. */
export function ActivityTab({ agentId }: { agentId: string }) {
  const expert = useExpert();
  const lastKey = useStore((s) => {
    let latest = 0;
    let count = 0;
    for (const r of s.sim.requests) {
      for (const m of r.messages) {
        if (m.from === agentId || m.to === agentId) {
          count += 1;
          if (m.at > latest) latest = m.at;
        }
      }
    }
    return `${count}:${latest}`;
  });
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const r of useStore.getState().sim.requests) {
      for (const m of r.messages) {
        if (m.from === agentId || (m.to === agentId && (m.type === 'HANDOFF' || m.type === 'CONFIRM'))) out.push({ msg: m, requestId: r.id, key: r.key, title: r.title });
      }
    }
    return out.sort((a, b) => b.msg.at - a.msg.at).slice(0, 40);
    // lastKey changes whenever this agent's messages change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId, lastKey]);

  if (!rows.length) return <EmptyState icon={<MessagesSquare size={22} />} title="Nothing yet" body="Its hand-offs and readbacks will show up here, linked to each case file." />;
  return (
    <Card padded={false}>
      <ul className="divide-y divide-line">
        {rows.map(({ msg, requestId, key, title }) => (
          <li key={`${requestId}-${msg.id}`}>
            <Link to={`/requests/${requestId}`} className="flex items-start gap-3 px-4 py-3 hover:bg-surface-2">
              <Badge tone={TYPE_TONE[msg.type] ?? 'neutral'} className="mt-0.5 shrink-0 font-mono">
                {msg.type}
              </Badge>
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] text-ink">{msg.text}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-muted">
                  <span className="font-mono font-semibold text-ink-2">{key}</span>
                  <span className="truncate">{title}</span>
                  <span>·</span>
                  <TimeAgo at={msg.at} />
                </div>
                {expert && msg.tech && <pre className="mt-1.5 overflow-x-auto rounded-lg bg-surface-2 p-2 font-mono text-[11.5px] whitespace-pre-wrap text-ink-2">{msg.tech}</pre>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
