import { motion } from 'framer-motion';
import { Check, RotateCcw, TowerControl, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { endedEarly, endedWhere } from '../../../domain/ended';
import { STEPS } from '../../../domain/pipeline';
import { fmtDayTime } from '../../../domain/time';
import type { Agent, RequestItem, StepDef } from '../../../domain/types';
import { useExpert } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { AgentAvatar, PersonAvatar } from '../../../ui/Avatar';
import { Badge } from '../../../ui/Badge';
import { Card, CardHeader } from '../../../ui/Card';
import { laneVar } from '../../../ui/colors';
import { cn } from '../../../ui/cn';
import { ProgressRing } from '../../../ui/Meters';
import { firstName, isClosed, signersOf, stepIndex, stepProgress } from '../shared/requestHelpers';
import { SimpleJourney } from './SimpleJourney';

type NodeState = 'done' | 'current' | 'ended' | 'todo';

/** Over the step at which a request ended without going live. */
function EndMark() {
  return (
    <span className="absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-surface bg-ink-2 text-surface">
      <X size={9} strokeWidth={4} aria-hidden="true" />
    </span>
  );
}

function GateNode({ step, state, request }: { step: StepDef; state: NodeState; request: RequestItem }) {
  const signers = step.gate ? signersOf(request, step.gate) : [];
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative flex h-12 w-12 items-center justify-center">
        {state === 'current' && <span className="absolute inset-0 rotate-45 animate-pulse-soft rounded-lg" style={{ boxShadow: '0 0 0 3px color-mix(in srgb, var(--person) 35%, transparent)' }} aria-hidden="true" />}
        <span
          className="absolute inset-1.5 rotate-45 rounded-md border-2"
          style={{
            borderColor: state === 'todo' ? 'var(--line-2)' : 'var(--person)',
            background: state === 'done' ? 'var(--person)' : state === 'current' ? 'color-mix(in srgb, var(--person) 16%, var(--surface))' : 'var(--surface)',
          }}
          aria-hidden="true"
        />
        <span className={cn('relative font-mono text-[12px] font-extrabold', state === 'done' ? 'text-white' : 'text-ink')}>{step.gate}</span>
        {state === 'ended' && <EndMark />}
      </div>
      {state === 'done' && signers.length > 0 && (
        <span className="flex -space-x-1.5" title={signers.map((s) => firstName(s.personaId)).join(', ')}>
          {signers.slice(0, 3).map((s) => (
            <PersonAvatar key={s.personaId} id={s.personaId} size="xs" ring />
          ))}
        </span>
      )}
    </div>
  );
}

function AgentNode({ step, state, request, agents }: { step: StepDef; state: NodeState; request: RequestItem; agents: Agent[] }) {
  const wayA = step.id === 'build' && request.buildWay === 'A' && request.builderId;
  const progress = state === 'current' ? stepProgress(request) : state === 'done' ? 1 : 0;
  const inner = wayA ? (
    <PersonAvatar id={request.builderId as string} size="md" />
  ) : step.kind === 'auto' ? (
    <span className="flex h-9 w-9 items-center justify-center rounded-[30%] bg-fc text-(--accent-ink)">
      <TowerControl size={18} aria-hidden="true" />
    </span>
  ) : agents[0] ? (
    <AgentAvatar agent={agents[0]} size="md" working={state === 'current' && request.stepState === 'working'} />
  ) : null;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className={cn('relative flex h-12 w-12 items-center justify-center', state === 'todo' && 'opacity-45 grayscale')}>
        {state === 'current' ? (
          <ProgressRing value={progress} size={48} stroke={4} color={laneVar(step.lane)}>
            {inner}
          </ProgressRing>
        ) : (
          inner
        )}
        {state === 'done' && (
          <span className="absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-surface bg-good text-white">
            <Check size={9} strokeWidth={4} aria-hidden="true" />
          </span>
        )}
        {state === 'ended' && <EndMark />}
      </div>
      {agents.length > 1 && !wayA && (
        <span className="flex -space-x-1.5">
          {agents.slice(1, 4).map((a) => (
            <AgentAvatar key={a.id} agent={a} size="xs" />
          ))}
        </span>
      )}
    </div>
  );
}

/** Simple view: five milestones, with all the steps one click away. Expert view: all 15 steps. */
export function StepTimeline({ request }: { request: RequestItem }) {
  const expert = useExpert();
  const [all, setAll] = useState(false);
  if (!expert && !all) return <SimpleJourney request={request} onShowAll={() => setAll(true)} />;
  return <FullTimeline request={request} />;
}

/** All 15 steps of the journey: agents as rounded squares, people's gates as diamonds. */
function FullTimeline({ request }: { request: RequestItem }) {
  const allAgents = useStore((s) => s.sim.agents);
  const scroller = useRef<HTMLDivElement>(null);
  const early = endedEarly(request);
  const current = early?.index ?? stepIndex(request.stepId);
  const landed = isClosed(request) && !early;

  useEffect(() => {
    const box = scroller.current;
    const el = box?.querySelector<HTMLElement>('[data-current="true"]');
    if (box && el) box.scrollTo({ left: Math.max(0, el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2), behavior: 'smooth' });
  }, [current]);

  return (
    <Card className="mb-4" padded={false}>
      <div className="px-5 pt-5">
        <CardHeader
          eyebrow="The journey"
          title={early ? `${endedWhere(request)}${early.step ? `: ${early.step.label}` : ''}` : landed ? 'Landed' : `Step ${current + 1} of ${STEPS.length}: ${STEPS[current]?.label}`}
          subtitle={early ? `It ended on ${fmtDayTime(early.at)} and did not go live.` : 'Agents work around the clock (squares). People decide at the diamonds. Every hand-off between them goes through Flight Control.'}
          actions={request.reworkCount > 0 ? <Badge tone="warn" icon={<RotateCcw size={12} />}>{request.reworkCount} rework loop{request.reworkCount > 1 ? 's' : ''}</Badge> : undefined}
        />
      </div>
      <div ref={scroller} className="overflow-x-auto px-5 pb-5">
        <ol className="relative flex min-w-max items-start">
          {STEPS.map((s, i) => {
            const state: NodeState = landed || i < current ? 'done' : i > current ? 'todo' : early ? 'ended' : 'current';
            const agents = (s.agentIds ?? []).map((id) => allAgents.find((a) => a.id === id)).filter((a): a is Agent => Boolean(a) && a?.status !== 'planned');
            return (
              <li key={s.id} data-state={state} data-current={state === 'current' || state === 'ended'} className="relative flex w-26 flex-col items-center text-center">
                {i < STEPS.length - 1 && (
                  <span className="absolute top-6 left-[calc(50%+26px)] h-0.5 w-[calc(100%-52px)] rounded-full bg-line-2" aria-hidden="true">
                    {state === 'done' && <motion.span className="block h-full rounded-full" style={{ background: laneVar(s.lane) }} initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 0.5, delay: i * 0.03 }} />}
                  </span>
                )}
                {s.kind === 'gate' ? <GateNode step={s} state={state} request={request} /> : <AgentNode step={s} state={state} request={request} agents={agents} />}
                <span className="mt-1.5 h-1 w-8 rounded-full" style={{ background: laneVar(s.lane), opacity: state === 'todo' ? 0.35 : 1 }} aria-hidden="true" />
                <span className={cn('mt-1 px-1 text-[11.5px] leading-tight font-semibold', state === 'todo' ? 'text-faint' : 'text-ink-2', (state === 'current' || state === 'ended') && 'text-ink')}>{s.label}</span>
                {state === 'current' && <span className="mt-0.5 rounded-full bg-accent-soft px-1.5 text-[10.5px] font-bold text-ink">now</span>}
                {state === 'ended' && <span className="mt-0.5 rounded-full bg-surface-3 px-1.5 text-[10.5px] font-bold text-ink-2">{early?.word === 'Stopped' ? 'stopped here' : 'ended here'}</span>}
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}
