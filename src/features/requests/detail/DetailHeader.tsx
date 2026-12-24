import { GitBranch, GitPullRequestArrow, Pause, Play, Power } from 'lucide-react';
import { KindBadge, StatusPill } from '../../../components/badges';
import { deptVar } from '../../../ui/colors';
import { PRIORITIES } from '../../../domain/pipeline';
import type { RequestItem } from '../../../domain/types';
import { useActions, useCan, useEra, useNow, useSending } from '../../../store/hooks';
import { PersonAvatar } from '../../../ui/Avatar';
import { Badge } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { Card } from '../../../ui/Card';
import { Toggle } from '../../../ui/Controls';
import { Tip } from '../../../ui/Layout';
import { FlipBox } from '../shared/FlipBox';
import { KeyChips } from '../shared/KeyChips';
import { StopOrReopen } from './LivePanels';
import { CHANNEL_WORDS, deptName, dueText, isClosed, personName } from '../shared/requestHelpers';

/** Title, keys and the two people-switches every request has: agents on/off for this item, and hold/resume. */
export function DetailHeader({ request: r }: { request: RequestItem }) {
  const era = useEra();
  const now = useNow();
  const { setPipeline, hold, resume } = useActions();
  const canSwitch = useCan('request.pipelineSwitch');
  const canHold = useCan('request.hold');
  const closed = isClosed(r);
  const sending = useSending(r.id);
  const due = dueText(r, now);
  const manualHold = r.stepState === 'hold' && (r.holdReason ?? '').startsWith('Held by');
  return (
    <Card className="mb-4" accent={deptVar(r.dept)}>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <KeyChips request={r} era={era} size="md" linked />
            <KindBadge kind={r.kind} />
            <FlipBox flipKey={r.status}>
              <StatusPill status={r.status} outcome={r.outcome} />
            </FlipBox>
            <Badge tone={r.priority === 'urgent' || r.priority === 'high' ? 'warn' : 'neutral'}>{PRIORITIES[r.priority].label} priority</Badge>
            {!closed && <Badge tone={due.late ? 'bad' : 'neutral'}>Due {due.text}</Badge>}
          </div>
          <h1 className="font-display text-[clamp(24px,3vw,34px)] leading-[1.08] font-extrabold tracking-[-0.02em] text-ink">{r.title}</h1>
          <p className="mt-1.5 max-w-[80ch] text-[14.5px] text-muted">{r.summary}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-ink-2">
            <span className="flex items-center gap-2">
              <PersonAvatar id={r.requesterId} size="sm" />
              Asked by <strong className="font-semibold text-ink">{personName(r.requesterId)}</strong> · {deptName(r.dept)} · via {CHANNEL_WORDS[r.channel]}
            </span>
            {r.projects.length > 0 && <span>Apps: {r.projects.map((p) => <code key={p} className="mr-1 rounded bg-surface-3 px-1 font-mono text-[12px]">{p}</code>)}</span>}
            {r.branch && (
              <span className="flex min-w-0 items-center gap-1.5">
                <GitBranch size={14} className="text-muted" aria-hidden="true" />
                <code className="truncate font-mono text-[12px] text-ink">{r.branch}</code>
              </span>
            )}
            {r.live?.pullUrl && (
              <a href={r.live.pullUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline">
                <GitPullRequestArrow size={14} aria-hidden="true" /> Pull request
              </a>
            )}
          </div>
        </div>
        {!closed && (
          <div className="flex flex-col items-start gap-2 rounded-2xl border border-line bg-surface-2 p-3 sm:items-end">
            <Tip text={canSwitch ? 'Same as typing /pipeline off: agents stop helping on this item and people carry on by hand.' : 'Owners and the assigned developer can switch agents off for one item.'}>
              <span className="flex items-center gap-2 text-[13px] font-semibold text-ink-2">
                <Power size={14} className={r.pipelineOn ? 'text-good' : 'text-muted'} aria-hidden="true" />
                Agents on this item
                <Toggle checked={r.pipelineOn} onChange={(on) => setPipeline(r.id, on)} label="Agents help on this item" disabled={!canSwitch || sending} tone="good" size="sm" />
              </span>
            </Tip>
            {canHold &&
              (manualHold ? (
                <Button size="sm" variant="secondary" icon={<Play size={14} />} disabled={sending} onClick={() => resume(r.id)}>
                  Resume (/resume)
                </Button>
              ) : (
                <Button size="sm" variant="ghost" icon={<Pause size={14} />} onClick={() => hold(r.id)} disabled={r.stepState === 'hold' || sending}>
                  Hold (/hold)
                </Button>
              ))}
            <StopOrReopen request={r} />
          </div>
        )}
        {closed && <StopOrReopen request={r} />}
      </div>
    </Card>
  );
}
