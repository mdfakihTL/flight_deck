import { AlertTriangle, Bot, CheckCircle2, CircleSlash, PauseCircle, RefreshCw, UserRound } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { docToDecide, liveRequestPath, NOW_ANCHOR, openQuestionsOf, pillOf, storyAnchor } from '../../domain/delivery';
import { answerRequest, retryRequest, type DocKind, type LiveDoc, type LiveQuestion, type LiveRequest } from '../../integrations/deliveryApi';
import { Button } from '../../ui/Button';
import { Card, CardHeader } from '../../ui/Card';
import { useCan } from '../../store/hooks';
import { ScrollLink } from '../../ui/ScrollLink';
import { PillBadge, Stamp } from './bits';
import { DecisionForm } from './DecisionForm';
import { GoBack } from './GoBack';
import { QuestionForm, ReadbackForm } from './QuestionForms';
import { ReleaseForm } from './ReleaseForm';
import type { RequestHandle } from './useDelivery';

interface NowProps {
  r: LiveRequest;
  sending: boolean;
  send: RequestHandle['send'];
  onRead: (d: LiveDoc) => void;
  /** This version was opened on this page. */
  wasRead: (d: LiveDoc) => boolean;
}

/** An agent asks whether this is the same as an earlier request. Whoever may open that one can look first. */
function Mentioned({ r, questions }: { r: LiveRequest; questions: readonly LiveQuestion[] }) {
  const seesAll = useCan('request.viewAll');
  const ids = [...new Set(questions.flatMap((q) => q.question.match(/\bREQ-\d{1,9}\b/g) ?? []))].filter((id) => id !== r.id);
  if (!seesAll || ids.length === 0) return null;
  return (
    <p className="mb-4 flex flex-wrap gap-x-3 text-[13.5px]" data-testid="live-mentioned">
      {ids.map((id) => <Link key={id} to={liveRequestPath(id)} className="font-semibold text-accent hover:underline">Open {id} to compare</Link>)}
    </p>
  );
}

function Questions({ r, sending, send }: Pick<NowProps, 'r' | 'sending' | 'send'>) {
  const open = openQuestionsOf(r.questions);
  const readback = open.find((q) => q.kind === 'readback');
  const answer = (answers: Parameters<typeof answerRequest>[1], assumeRest: boolean): Promise<boolean> =>
    send(() => answerRequest(r.id, answers, assumeRest), { title: 'Answers sent', body: 'The agent carries on. This page updates by itself.' });
  if (readback) return <ReadbackForm key={readback.id} question={readback} decisions={r.design.decisions} assumptions={r.design.assumptions} sending={sending} onSend={answer} />;
  return <><Mentioned r={r} questions={open} /><QuestionForm questions={open} design={r.stage === 'interview'} sending={sending} onSend={answer} /></>;
}

/** The stories whose code waits for this person, each one press away. */
function Reviews({ refs }: { refs: readonly string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-surface-2 px-4 py-3 text-[14px] text-ink-2" data-testid="live-reviews">
      <span>Read it, then approve it or ask for changes:</span>
      {refs.map((ref) => <ScrollLink key={ref} targetId={storyAnchor(ref)} className="font-semibold text-accent hover:underline">The code for {ref}</ScrollLink>)}
    </div>
  );
}

function SameAs({ id, mayOpen }: { id: string; mayOpen: boolean }) {
  if (!mayOpen) return <p className="text-[13.5px] text-ink-2" data-testid="live-duplicate">It asks for the same as an earlier request, <strong className="text-ink">{id}</strong>. Your product owner can tell you how that one is going.</p>;
  return <p className="text-[13.5px] text-ink-2" data-testid="live-duplicate">It asks for the same as an earlier request. Follow that one: <Link to={liveRequestPath(id)} className="font-semibold text-accent hover:underline">{id}</Link>.</p>;
}

const reviewsOf = (r: LiveRequest): string[] => [...new Set(r.code.filter((c) => c.canDecide).map((c) => c.ref))];

function heading(r: LiveRequest): string {
  if (r.stage === 'done') return 'This request is done';
  if (r.stage === 'cancelled') return 'This request was cancelled';
  if (r.onHold) return 'On hold';
  if (r.waiting.by === 'agent') {
    if (r.waiting.stopped) return `${r.waiting.who} could not finish`;
    return r.waiting.problem && !r.waiting.working ? `${r.waiting.who} will try again soon` : `${r.waiting.who} is working`;
  }
  if (r.can.release) return 'Is the result right?';
  if (r.can.decide) return r.stage === 'brd_review' ? 'Is the BRD right?' : 'Does this architecture go ahead?';
  const open = openQuestionsOf(r.questions);
  if (r.can.answer && open.length > 0) {
    return open.some((q) => q.kind === 'readback') ? 'Did the agent understand it right?' : `${r.stage === 'clarify' ? 'POA' : 'The Architecture agent'} has ${open.length === 1 ? 'a question' : `${open.length} questions`} for you`;
  }
  if (r.stage !== 'build') return 'Waiting for someone else';
  if (reviewsOf(r).length > 0) return 'There is code for you to review';
  return r.toReview > 0 ? 'Code waits for a review' : 'The team is building it';
}

function iconOf(r: LiveRequest): ReactNode {
  if (r.stage === 'done') return <CheckCircle2 size={18} className="text-good-ink" />;
  if (r.stage === 'cancelled') return <CircleSlash size={18} />;
  if (r.onHold) return <PauseCircle size={18} />;
  if (r.waiting.by === 'agent') return r.waiting.stopped ? <AlertTriangle size={18} className="text-bad-ink" /> : <Bot size={18} className="text-accent" />;
  return <UserRound size={18} />;
}

const accentOf = (r: LiveRequest, mine: boolean): string => (r.stage === 'done' ? 'var(--good)' : mine ? 'var(--warn)' : r.waiting.by === 'agent' && !r.onHold ? 'var(--agent)' : 'var(--line-2)');

/** What the request waits for right now and, when it is this person's move, the form to make it. */
export function NowPanel(p: NowProps) {
  const { r, sending, send } = p;
  const doc = docToDecide(r);
  // The version of each document that was there when this person first could decide on it here.
  const [first, setFirst] = useState<Partial<Record<DocKind, number>>>({});
  const kind = doc?.kind;
  const version = doc?.version;
  useEffect(() => {
    if (kind && version !== undefined) setFirst((f) => (f[kind] === undefined ? { ...f, [kind]: version } : f));
  }, [kind, version]);
  const unseen = doc !== undefined && doc.version > (first[doc.kind] ?? doc.version) && !p.wasRead(doc);
  const answering = r.can.answer && openQuestionsOf(r.questions).length > 0;
  const reviews = reviewsOf(r);
  const mine = answering || r.can.decide || r.can.release || reviews.length > 0;
  const stuck = r.waiting.by === 'agent' && r.waiting.problem !== null && !r.onHold;
  const others = r.waiting.by === 'people' && !r.onHold && !mine && (r.stage !== 'build' || r.toReview > 0);
  const same = r.stage === 'cancelled' ? r.duplicateOf : null;
  return (
    <Card id={NOW_ANCHOR} tabIndex={-1} className="outline-none" accent={accentOf(r, mine)} data-testid="live-now" data-stage={r.stage}>
      <CardHeader
        icon={iconOf(r)}
        title={heading(r)}
        subtitle={r.waiting.what ? <>{r.waiting.what} Since <Stamp at={r.waiting.since} />.</> : undefined}
        actions={<PillBadge pill={pillOf(r)} testId="live-pill" />}
        className={mine || stuck || others || same || r.back.length > 0 ? undefined : 'mb-0'}
      />
      {same && <SameAs id={same} mayOpen={r.duplicateMayOpen} />}
      {others && <p className="text-[13.5px] text-ink-2" data-testid="live-who">Who can do it: <strong className="text-ink">{r.waiting.who}</strong>. {r.jira ? 'It can be done here or in Jira.' : ''}</p>}
      {stuck && (
        <div className="space-y-3">
          <p className="rounded-xl bg-[color-mix(in_srgb,var(--warn)_12%,transparent)] px-3.5 py-2.5 text-[13.5px] break-words text-warn-ink" data-testid="live-problem">
            {r.waiting.problem}{r.waiting.working ? ' It is trying again now.' : !r.waiting.stopped ? ' It tries again by itself.' : r.can.retry ? '' : ' Tell a tech lead: they can start it again.'}
          </p>
          {r.can.retry && <Button variant="primary" size="sm" disabled={sending} icon={<RefreshCw size={14} />} onClick={() => void send(() => retryRequest(r.id), { title: 'Trying again' })} data-testid="live-retry">Try again now</Button>}
        </div>
      )}
      {answering && <Questions r={r} sending={sending} send={send} />}
      {r.can.decide && doc && <DecisionForm key={doc.kind} r={r} sending={sending} send={send} onRead={p.onRead} doc={doc} unseen={unseen} />}
      {reviews.length > 0 && <Reviews refs={reviews} />}
      {r.can.release && <ReleaseForm key={r.waiting.since} r={r} sending={sending} send={send} onRead={p.onRead} />}
      <GoBack r={r} sending={sending} send={send} />
    </Card>
  );
}
