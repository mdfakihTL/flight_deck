import { FastForward, FlaskConical, OctagonX, PartyPopper, Pause, Play, Terminal, Timer } from 'lucide-react';
import { Fragment } from 'react';
import { NeedRole } from '../../../components/RoleHints';
import { DEMO_DATA } from '../../../config/demoData';
import { primaryAgentId } from '../../../domain/engine/steps';
import { endedEarly, type EndedEarly } from '../../../domain/ended';
import { waitsItsTurn } from '../../../domain/turn';
import { STEPS, stepById } from '../../../domain/pipeline';
import { fmtDayTime, fmtDuration, MINUTE } from '../../../domain/time';
import type { Agent, RequestItem } from '../../../domain/types';
import { useActions, useCan, useNames, useSending } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { AgentAvatar, PersonAvatar } from '../../../ui/Avatar';
import { Button } from '../../../ui/Button';
import { laneVar } from '../../../ui/colors';
import { ProgressBar } from '../../../ui/Meters';
import { TimeAgo } from '../../../ui/Layout';
import { lastMessage, personName, stepProgress } from '../shared/requestHelpers';
import { PushedButton } from './LivePanels';

/** An agent (or the developer, Way A) is working on the current step. */
export function AgentWorking({ request }: { request: RequestItem }) {
  const step = stepById(request.stepId);
  const names = useNames();
  const allAgents = useStore((s) => s.sim.agents);
  const { nudge } = useActions();
  const agentId = primaryAgentId(request);
  const agents = (step.agentIds ?? []).map((id) => allAgents.find((a) => a.id === id)).filter((a): a is Agent => Boolean(a) && a?.status !== 'planned');
  const lead = agents.find((a) => a.id === agentId);
  const progress = stepProgress(request);
  const beat = lastMessage(request, 'WORKING');
  const paused = lead && (lead.status === 'paused' || lead.status === 'resting');
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {agentId ? (
          <span className="flex -space-x-2">
            {agents.map((a) => (
              <AgentAvatar key={a.id} agent={a} size="lg" working={!paused} status={a.status} />
            ))}
          </span>
        ) : (
          <PersonAvatar id={request.builderId ?? 'kabir'} size="lg" />
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-bold text-ink">
            {agentId ? `${agents.map((a) => a.name).join(' + ')} ${agents.length > 1 ? 'are' : 'is'} on it` : `${personName(request.builderId)} is building it (Way A)`}
          </div>
          <div className="text-[13px] text-muted">{step.plain}</div>
        </div>
      </div>
      <ProgressBar value={progress} color={laneVar(step.lane)} height={10} label="Step progress" striped={!paused} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
        {!request.live?.byHand && <span className="flex items-center gap-1">
          <Timer size={13} aria-hidden="true" /> about {fmtDuration(Math.max(1, request.workLeft) * MINUTE)} of {agentId ? 'agent' : 'office'} time left
        </span>}
        {beat && (
          <span>
            {DEMO_DATA ? 'Last heartbeat' : 'Last word'} <TimeAgo at={beat.at} /> from {names[beat.from] ?? beat.from}{!DEMO_DATA && `: ${beat.text}`}
          </span>
        )}
        {paused && <span className="font-semibold text-warn-ink">{lead?.name} agent is {lead?.status}: its jobs wait where they are.</span>}
        {!agentId && DEMO_DATA && <span>The developer works in office hours (9–6). Agents work around the clock.</span>}
      </div>
      <PushedButton request={request} />
      {agentId && DEMO_DATA && (
        <Button size="sm" variant="ghost" icon={<FastForward size={14} />} onClick={() => nudge(request.id)} title="Presenter shortcut: finish this agent step now">
          Skip ahead (presenter)
        </Button>
      )}
    </div>
  );
}

const TEST_STEPS = ['test', 'h5', 'h6', 'release', 'h4'];

/** QA (or a developer) can ask the Testing agent for a run any time after dev. */
export function TestCommands({ request }: { request: RequestItem }) {
  const can = useCan('cmd.test');
  const { agentTest } = useActions();
  const sending = useSending(request.id);
  if (!TEST_STEPS.includes(request.stepId)) return null;
  return (
    <div className="rounded-2xl border border-line bg-surface-2 p-3">
      <div className="mb-2 flex items-center gap-2 text-[13px] font-bold text-ink-2">
        <FlaskConical size={15} className="text-test" aria-hidden="true" />
        Ask the Testing agent
      </div>
      {can ? (
        <div className="flex flex-wrap gap-2">
          {(['smoke', 'all', 'load'] as const).map((s) => (
            <Button key={s} size="sm" variant="secondary" icon={<Terminal size={13} />} disabled={sending} onClick={() => agentTest(request.id, s)}>
              /agent test {s}
            </Button>
          ))}
        </div>
      ) : (
        <NeedRole permission="cmd.test" why="Only QA, developers and tech leads command the Testing agent." />
      )}
    </div>
  );
}

/** On hold: a person's /hold, a budget rule or an approval it waits for. */
export function HoldPanel({ request }: { request: RequestItem }) {
  const canHold = useCan('request.hold');
  const { resume } = useActions();
  const sending = useSending(request.id);
  const reason = request.holdReason ?? 'On hold';
  /** Somebody put it on hold, or an agent gave up: a person starts it again. */
  const manual = reason.startsWith('Held by');
  const stopped = reason.startsWith('Stopped after');
  const turn = waitsItsTurn(request);
  const budget = !turn && /budget|ceiling|cap of/i.test(reason);
  const approval = !turn && /approval/i.test(reason);
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--warn)_55%,transparent)] bg-[color-mix(in_srgb,var(--warn)_10%,var(--surface))] p-3">
        <Pause size={18} className="mt-0.5 shrink-0 text-warn-ink" aria-hidden="true" />
        <div>
          <div className="text-[14.5px] font-bold text-ink">{reason}</div>
          <div className="text-[12.5px] text-muted">
            {turn && 'It goes on by itself. Nobody has to press anything here.'}
            {budget && 'Budget holds clear by themselves after a top-up, or at midnight for agent ceilings. Nothing is lost.'}
            {approval && 'It moves on the moment the approval is given. Find it in the Approvals list.'}
            {manual && 'Flight Control resumes it from exactly where it stopped.'}
            {stopped && 'Nothing is lost. Resume, and the agent tries this step again.'}
          </div>
        </div>
      </div>
      {(manual || stopped) && (canHold ? <Button variant="primary" icon={<Play size={15} />} disabled={sending} onClick={() => resume(request.id)}>Resume</Button> : <NeedRole permission="request.hold" />)}
    </div>
  );
}

/** Over before it went live: what happened, where, when and why. */
function EndedPanel({ request, ended }: { request: RequestItem; ended: EndedEarly }) {
  const why = lastMessage(request, 'ACK')?.text ?? (DEMO_DATA ? 'The requester was told why, in the channel they used.' : 'The case file says why.');
  const facts: [string, string][] = [['When', fmtDayTime(ended.at)], ...(ended.step ? [['Where', `Step ${ended.index + 1} of ${STEPS.length}: ${ended.step.label}`] as [string, string]] : []), ['Why', why]];
  return (
    <div role="group" aria-label="How it ended" className="flex items-start gap-3 rounded-2xl border border-line-2 bg-surface-2 p-4">
      <OctagonX size={20} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
      <div className="min-w-0">
        <div className="font-display text-[18px] font-extrabold text-ink">{request.outcome ?? ended.word}</div>
        <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-[13px]">
          {facts.map(([name, text]) => (
            <Fragment key={name}>
              <dt className="font-semibold text-ink-2">{name}</dt>
              <dd className="break-words text-muted">{text}</dd>
            </Fragment>
          ))}
        </dl>
      </div>
    </div>
  );
}

export function ClosedPanel({ request }: { request: RequestItem }) {
  const ended = endedEarly(request);
  if (ended) return <EndedPanel request={request} ended={ended} />;
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--good)_45%,transparent)] bg-[color-mix(in_srgb,var(--good)_8%,var(--surface))] p-4">
      <PartyPopper size={22} className="text-good" aria-hidden="true" />
      <div>
        <div className="font-display text-[18px] font-extrabold text-ink">{request.outcome ?? 'Closed'}</div>
        <div className="text-[13px] text-muted">{DEMO_DATA ? 'The requester heard it is live, in the channel they first used. The project graph added the feature to the catalogue.' : 'It is live. The release notes say where to find it, and how to go back.'}</div>
      </div>
    </div>
  );
}
