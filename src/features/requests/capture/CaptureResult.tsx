import { motion } from 'framer-motion';
import { ArrowRight, Bug, CheckCircle2, CircleHelp, ClipboardList, PartyPopper, PenLine } from 'lucide-react';
import { useMemo } from 'react';
import type { RequestItem } from '../../../domain/types';
import { useActions, usePersona, useRequest, useSending } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { ActorAvatar } from '../../../ui/Avatar';
import { Button, LinkButton } from '../../../ui/Button';
import { Card, CardHeader } from '../../../ui/Card';
import { HoldPanel } from '../detail/WorkPanels';
import { CandidatePicker } from '../shared/CandidatePicker';
import { lastMessage } from '../shared/requestHelpers';

function Actions({ request, onAgain }: { request: RequestItem; onAgain: () => void }) {
  return (
    <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
      <LinkButton to={`/requests/${request.id}`} variant="primary" icon={<ClipboardList size={15} />} iconRight={<ArrowRight size={15} />}>
        Open the case file
      </LinkButton>
      <LinkButton to="/requests" variant="secondary">
        See the board
      </LinkButton>
      <Button variant="ghost" icon={<PenLine size={15} />} onClick={onAgain}>
        Ask something else
      </Button>
    </div>
  );
}

function Notes({ request }: { request: RequestItem }) {
  const notes = request.messages.filter((m) => m.type === 'NOTE' && m.from === 'intake');
  if (!notes.length) return null;
  return (
    <ul className="mt-3 space-y-1.5">
      {notes.map((m) => (
        <li key={m.id} className="flex gap-2 text-[13px] text-ink-2">
          <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />
          {m.text}
        </li>
      ))}
    </ul>
  );
}

function PickedSummary({ request }: { request: RequestItem }) {
  const requests = useStore((s) => s.sim.requests);
  const children = useMemo(() => requests.filter((r) => r.messages.some((m) => m.text.startsWith(`Split from ${request.key}`))), [requests, request.key]);
  const filed = [request, ...children].filter((r) => r.status !== 'closed' && r.status !== 'not_taken');
  return (
    <div>
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mb-3 flex items-center gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--good)_45%,transparent)] bg-[color-mix(in_srgb,var(--good)_8%,var(--surface))] p-3">
        <PartyPopper size={22} className="text-good" aria-hidden="true" />
        <div>
          <div className="font-display text-[17px] font-extrabold text-ink">{filed.length ? `${filed.length} item${filed.length > 1 ? 's' : ''} submitted` : 'Nothing new to file'}</div>
          <div className="text-[13px] text-muted">{filed.length ? 'Each has its own case file. The Requirements agent researches them, overnight if needed.' : request.outcome ?? 'You were linked to what already exists.'}</div>
        </div>
      </motion.div>
      <ul className="space-y-1.5">
        {filed.map((r) => (
          <li key={r.id}>
            <LinkButton to={`/requests/${r.id}`} variant="ghost" size="sm" iconRight={<ArrowRight size={13} />}>
              <span className="font-mono text-muted">{r.key}</span> {r.title}
            </LinkButton>
          </li>
        ))}
      </ul>
      <Notes request={request} />
    </div>
  );
}

/** Intake opens its reply with one of these; the card's title says the same. */
const REPLY_OPENING = /^(Answered from the knowledge base|No sure answer was found): /;
const UNSURE = 'A question without a sure answer';

/** What happened to the message: candidates to pick, a bug filed, or a question answered. */
export function CaptureResult({ requestId, onAgain }: { requestId: string; onAgain: () => void }) {
  const request = useRequest(requestId);
  const persona = usePersona();
  const { pickItems } = useActions();
  const sending = useSending(requestId);
  if (!request) return null;

  if (request.stepId === 'intake' && request.stepState === 'hold') {
    return (
      <Card>
        <CardHeader icon={<ClipboardList size={17} />} eyebrow={request.key} title="Your message is safe, but Intake is stuck" subtitle="Nothing was lost. It carries on from here as soon as this is solved." />
        <HoldPanel request={request} />
        <Actions request={request} onAgain={onAgain} />
      </Card>
    );
  }

  if (request.kind === 'question') {
    const answer = lastMessage(request, 'DONE', 'intake');
    const unsure = request.outcome === UNSURE;
    return (
      <Card>
        <CardHeader icon={<CircleHelp size={17} />} eyebrow="Question" title={unsure ? 'No sure answer yet' : 'Answered straight away'} subtitle={unsure ? 'The knowledge base does not hold it. Intake says who may know.' : 'Intake answered from the knowledge base. No request was needed.'} />
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface-2 p-3">
          <ActorAvatar id="intake" size="md" />
          <p className="text-[14px] text-ink">{answer?.text.replace(REPLY_OPENING, '') ?? 'Answered.'}</p>
        </div>
        <Actions request={request} onAgain={onAgain} />
      </Card>
    );
  }

  if (request.kind === 'bug') {
    const steps = request.messages.filter((m) => m.type === 'DONE');
    return (
      <Card>
        <CardHeader icon={<Bug size={17} />} eyebrow="Bug, not a change" title={`Filed as ${request.jiraKeys[0] ?? 'a bug'}`} subtitle="Bugs skip TDRF. They are reproduced first, so nobody spends time on a fix for a bug that isn’t real." />
        <ol className="space-y-2">
          {steps.map((m, i) => (
            <motion.li key={m.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 * i }} className="flex items-start gap-3">
              <ActorAvatar id={m.from} size="sm" />
              <span className="text-[13.5px] text-ink-2">{m.text}</span>
            </motion.li>
          ))}
        </ol>
        <p className="mt-3 text-[13px] text-muted">Next: a developer chooses how to fix it (gate H3).</p>
        <Actions request={request} onAgain={onAgain} />
      </Card>
    );
  }

  const picking = request.stepId === 'h0' && request.stepState === 'waiting' && request.candidates;
  const n = request.candidates?.length ?? 1;
  return (
    <Card>
      <CardHeader icon={<ClipboardList size={17} />} eyebrow={`H0 · ${request.key}`} title={picking ? `We found ${n} thing${n > 1 ? 's' : ''} in your message` : 'Thanks, it’s in'} subtitle={picking ? request.live?.canKeepTogether ? 'Tick the ones to take up. Then say whether each gets its own case file, or they stay together.' : 'Tick the ones to take up. Each picked item gets its own case file from this moment.' : undefined} />
      {picking && request.candidates ? (
        <CandidatePicker candidates={request.candidates} canPick={persona.id === request.requesterId} canKeepTogether={request.live?.canKeepTogether} sending={sending} onSubmit={(ids, together) => pickItems(request.id, ids, together)} />
      ) : (
        <PickedSummary request={request} />
      )}
      <Actions request={request} onAgain={onAgain} />
    </Card>
  );
}
