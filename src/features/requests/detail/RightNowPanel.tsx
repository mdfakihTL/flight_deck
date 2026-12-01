import { motion } from 'framer-motion';
import { FileText, Radar } from 'lucide-react';
import { GateBadge } from '../../../components/badges';
import { NeedRole } from '../../../components/RoleHints';
import { stepById } from '../../../domain/pipeline';
import type { RequestItem } from '../../../domain/types';
import { useActions, useNames, usePersona } from '../../../store/hooks';
import { waitingOn } from '../../../store/selectors';
import { Card, CardHeader } from '../../../ui/Card';
import { CandidatePicker } from '../shared/CandidatePicker';
import { GateDecisionForm } from '../shared/GateDecisionForm';
import { QuestionAnswerForm } from '../shared/QuestionAnswerForm';
import { evidenceFor, isClosed } from '../shared/requestHelpers';
import { BuildChoice } from './BuildChoice';
import { AgentWorking, ClosedPanel, HoldPanel, TestCommands } from './WorkPanels';

function Evidence({ request, onOpen }: { request: RequestItem; onOpen: (id: string) => void }) {
  const items = evidenceFor(request);
  if (!items.length) return null;
  return (
    <div className="mb-4">
      <div className="mb-1.5 text-[12px] font-bold tracking-[0.08em] text-faint uppercase">Look before you decide</div>
      <div className="flex flex-wrap gap-2">
        {items.map((a) => (
          <button key={a.id} type="button" onClick={() => onOpen(a.id)} className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-2.5 py-1.5 text-[12.5px] font-semibold text-ink-2 hover:border-accent hover:text-ink">
            <FileText size={13} aria-hidden="true" />
            {a.title} <span className="font-mono text-[11px] text-muted">{a.version}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Body({ request, onOpenArtifact }: { request: RequestItem; onOpenArtifact: (id: string) => void }) {
  const persona = usePersona();
  const { pickItems } = useActions();
  const step = stepById(request.stepId);
  if (isClosed(request)) return <ClosedPanel request={request} />;
  if (request.stepState === 'hold') return <HoldPanel request={request} />;
  if (request.stepState === 'question') return <QuestionAnswerForm request={request} />;
  if (step.kind === 'gate' && request.stepState === 'waiting') {
    if (request.stepId === 'h3') return (<><Evidence request={request} onOpen={onOpenArtifact} /><BuildChoice request={request} /></>);
    if (request.stepId === 'h0' && request.candidates) {
      const mine = persona.id === request.requesterId;
      return (
        <div className="space-y-3">
          <CandidatePicker candidates={request.candidates} canPick={mine} onSubmit={(ids) => pickItems(request.id, ids)} />
          {!mine && <NeedRole roles={['requester']} why="Only the person who asked picks what to take up (H0)." />}
        </div>
      );
    }
    return (
      <>
        <Evidence request={request} onOpen={onOpenArtifact} />
        <GateDecisionForm request={request} />
      </>
    );
  }
  if (step.kind === 'agent' && request.stepState === 'working') return <AgentWorking request={request} />;
  return <p className="text-sm text-muted">Moving to the next step…</p>;
}

/** What is happening to this request this minute, and what you (as this role) can do about it. */
export function RightNowPanel({ request, onOpenArtifact }: { request: RequestItem; onOpenArtifact: (id: string) => void }) {
  const names = useNames();
  const step = stepById(request.stepId);
  const w = waitingOn(request, names);
  const closed = isClosed(request);
  return (
    <Card className="mb-4" glow accent="var(--accent)">
      <CardHeader
        icon={<Radar size={17} className="text-accent" />}
        eyebrow="Right now"
        title={closed ? 'This request has landed' : w.who === 'agent' ? 'Agents at work' : `Waiting for ${w.text.replace(/^H\d: /, '')}`}
        subtitle={closed ? undefined : step.plain}
        actions={step.gate && !closed ? <GateBadge gate={step.gate} /> : undefined}
      />
      <motion.div key={`${request.stepId}-${request.stepState}-${request.awaitingConfirm ? 'c' : ''}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        <Body request={request} onOpenArtifact={onOpenArtifact} />
      </motion.div>
      {!closed && (
        <div className="mt-4">
          <TestCommands request={request} />
        </div>
      )}
    </Card>
  );
}
