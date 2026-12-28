import { FileText, Terminal } from 'lucide-react';
import { GateBadge, KindBadge } from '../../../components/badges';
import { NeedRole, WallNotice } from '../../../components/RoleHints';
import { stepById } from '../../../domain/pipeline';
import type { InboxItem } from '../../../store/selectors';
import { useActions, useEra, usePersona, useRequest, useSending } from '../../../store/hooks';
import { ActorAvatar, PersonAvatar } from '../../../ui/Avatar';
import { Badge } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { CandidatePicker } from '../../requests/shared/CandidatePicker';
import { GateDecisionForm } from '../../requests/shared/GateDecisionForm';
import { KeyChips } from '../../requests/shared/KeyChips';
import { QuestionAnswerForm } from '../../requests/shared/QuestionAnswerForm';
import { deptName, evidenceFor, firstName, lastMessage, personName } from '../../requests/shared/requestHelpers';
import { CardShell } from './CardShell';

function Who({ requesterId, dept }: { requesterId: string; dept: Parameters<typeof deptName>[0] }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <PersonAvatar id={requesterId} size="xs" />
      {personName(requesterId)} · {deptName(dept)}
    </span>
  );
}

export function GateCard({ item }: { item: InboxItem }) {
  const r = useRequest(item.requestId);
  const era = useEra();
  if (!r) return null;
  const step = stepById(r.stepId);
  const evidence = evidenceFor(r);
  return (
    <CardShell
      accent="var(--person)"
      badges={
        <>
          {step.gate && <GateBadge gate={step.gate} />}
          <KeyChips request={r} era={era} limit={2} />
          <KindBadge kind={r.kind} />
        </>
      }
      title={`${step.label}: ${r.title}`}
      detail={<Who requesterId={r.requesterId} dept={r.dept} />}
      dueAt={item.dueAt}
      link={{ to: `/requests/${r.id}`, label: 'Open the case file' }}
    >
      {evidence.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {evidence.map((a) => (
            <Badge key={a.id} icon={<FileText size={11} />}>
              {a.title} {a.version}
            </Badge>
          ))}
        </div>
      )}
      <GateDecisionForm request={r} compact />
    </CardShell>
  );
}

export function PickCard({ item }: { item: InboxItem }) {
  const r = useRequest(item.requestId);
  const persona = usePersona();
  const { pickItems } = useActions();
  const sending = useSending(item.requestId ?? '');
  if (!r?.candidates) return null;
  return (
    <CardShell accent="var(--business)" badges={<GateBadge gate="H0" />} title={item.title} detail={`${r.key} · via ${r.channel === 'gchat' ? 'Google Chat' : r.channel.replace('_', ' ')}`} link={{ to: `/requests/${r.id}`, label: 'Open the case file' }}>
      <CandidatePicker candidates={r.candidates} canPick={persona.id === r.requesterId} canKeepTogether={r.live?.canKeepTogether} sending={sending} onSubmit={(ids, together) => pickItems(r.id, ids, together)} compact />
    </CardShell>
  );
}

export function QuestionCard({ item }: { item: InboxItem }) {
  const r = useRequest(item.requestId);
  if (!r) return null;
  return (
    <CardShell accent="var(--serious)" badges={<Badge tone="warn">Agent question</Badge>} title={r.title} detail={`${r.key} · the request waits; the agent carries on with other work`} dueAt={item.dueAt} link={{ to: `/requests/${r.id}`, label: 'Open the case file' }}>
      <QuestionAnswerForm request={r} />
    </CardShell>
  );
}

export function ConfirmCard({ item }: { item: InboxItem }) {
  const r = useRequest(item.requestId);
  const persona = usePersona();
  const { confirmBuild } = useActions();
  const sending = useSending(item.requestId ?? '');
  if (!r) return null;
  const rb = lastMessage(r, 'READBACK', 'coding');
  const mine = r.builderId === persona.id;
  return (
    <CardShell accent="var(--agent)" badges={<GateBadge gate="H3" />} title={`/confirm: ${r.title}`} detail={`${r.key} · ${r.branch ?? 'story branch'}`} link={{ to: `/requests/${r.id}`, label: 'Open the case file' }}>
      <div className="flex items-start gap-2.5 rounded-xl bg-surface-2 p-3 text-[13.5px] text-ink-2">
        <ActorAvatar id="coding" size="sm" />
        <span>{rb?.text ?? 'The Coding agent read back its plan.'}</span>
      </div>
      <div className="mt-3">
        {mine ? (
          <Button variant="primary" icon={<Terminal size={15} />} disabled={sending} onClick={() => confirmBuild(r.id)}>
            /confirm
          </Button>
        ) : (
          <NeedRole roles={['developer']} why={`Only ${firstName(r.builderId)} can confirm.`} />
        )}
      </div>
    </CardShell>
  );
}

/** Shown for a gate this person can't sign because they built it: the wall working. */
export function BlockedGateCard({ item }: { item: InboxItem }) {
  const r = useRequest(item.requestId);
  const { decideGate } = useActions();
  if (!r) return null;
  const step = stepById(r.stepId);
  return (
    <CardShell accent="var(--wall)" muted badges={<>{step.gate && <GateBadge gate={step.gate} />}<Badge tone="wall">Your own work</Badge></>} title={`${step.label}: ${r.title}`} detail={r.key} link={{ to: `/requests/${r.id}`, label: 'Open the case file' }}>
      <WallNotice reason={item.blockedReason ?? 'Nobody approves their own work.'} compact />
      <Button className="mt-2" size="sm" variant="ghost" onClick={() => decideGate(r.id, step.options?.[0] ?? 'Approve')}>
        Try to approve it anyway
      </Button>
    </CardShell>
  );
}
