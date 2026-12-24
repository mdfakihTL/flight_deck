import { CornerUpLeft, GitPullRequestArrow, Loader2, OctagonX, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import type { RequestItem } from '../../../domain/types';
import { useActions, useAgent, usePersona, useSending, useExpert } from '../../../store/hooks';
import { AgentAvatar } from '../../../ui/Avatar';
import { Button } from '../../../ui/Button';
import { inputClass } from '../../../ui/Controls';
import { cn } from '../../../ui/cn';

/** Small panels only the real floor needs. On the demo floor a request carries no `live`, and nothing shows. */

/** After /agent build: the Coding agent reads before it says what it will change. */
export function ReadingSpecPack({ request }: { request: RequestItem }) {
  const coding = useAgent('coding');
  return (
    <div className="flex items-center gap-3" role="status">
      {coding && <AgentAvatar agent={coding} size="lg" working status={coding.status} />}
      <div className="min-w-0">
        <div className="text-[15px] font-bold text-ink">The Coding agent is reading the spec pack</div>
        <div className="text-[13px] text-muted">It reads back what it will change on {request.branch ?? 'the story branch'}. Nothing starts until you type /confirm.</div>
      </div>
    </div>
  );
}

/** Way A: the developer says when their work is on the branch. */
export function PushedButton({ request }: { request: RequestItem }) {
  const persona = usePersona();
  const { pushed } = useActions();
  const sending = useSending(request.id);
  if (!request.live?.byHand) return null;
  if (persona.id !== request.builderId && persona.role !== 'developer' && persona.role !== 'tech_lead') return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="primary" disabled={sending} icon={sending ? <Loader2 size={15} className="animate-spin" /> : <GitPullRequestArrow size={15} />} onClick={() => pushed(request.id)}>
        My work is on the branch
      </Button>
      <span className="min-w-0 flex-1 basis-60 text-[12.5px] text-muted">Push to {request.branch ?? 'the story branch'} first. Then it is read, and a colleague reviews it.</span>
    </div>
  );
}

/** A quiet way back from a decision, with one question in between. */
export function TakeBack({ request }: { request: RequestItem }) {
  const { takeBack } = useActions();
  const sending = useSending(request.id);
  const [asking, setAsking] = useState(false);
  const expert = useExpert();
  const back = request.live?.takeBack;
  if (!back) return null;
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="mt-4 inline-flex items-center gap-1.5 rounded-md text-[12.5px] font-semibold text-muted hover:text-ink">
        <CornerUpLeft size={13} aria-hidden="true" /> {expert ? `Take back the decision at ${back.gate}` : 'Take back the last decision'}
      </button>
    );
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
      <span className="min-w-0 flex-1 basis-60 text-[13px] text-ink-2">{expert ? `It goes back to ${back.gate} and waits there for a decision again.` : 'It then waits for that decision again.'} What was made after it is set aside, not deleted.</span>
      <Button size="sm" variant="primary" disabled={sending} icon={<CornerUpLeft size={14} />} onClick={() => { takeBack(request.id, back.stage); setAsking(false); }}>Take it back</Button>
      <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>Keep it</Button>
    </div>
  );
}

/** Stopping a request for good needs a reason; opening it again needs one click. */
export function StopOrReopen({ request }: { request: RequestItem }) {
  const { stopRequest, reopenRequest } = useActions();
  const sending = useSending(request.id);
  const [asking, setAsking] = useState(false);
  const [why, setWhy] = useState('');
  if (request.live?.canReopen) {
    return <Button size="sm" variant="ghost" disabled={sending} icon={<RotateCcw size={14} />} onClick={() => reopenRequest(request.id)}>Open it again</Button>;
  }
  if (!request.live?.canStop) return null;
  if (!asking) return <Button size="sm" variant="ghost" icon={<OctagonX size={14} />} onClick={() => setAsking(true)}>Stop this request</Button>;
  return (
    <form
      className="w-full space-y-2 sm:w-72"
      onSubmit={(e) => {
        e.preventDefault();
        if (why.trim().length < 3 || sending) return;
        stopRequest(request.id, why.trim());
        setAsking(false);
      }}
    >
      <label className="block">
        <span className="mb-1 block text-[12.5px] font-semibold text-ink-2">Why does it stop?</span>
        <input autoFocus className={cn(inputClass, 'py-1.5')} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Everybody involved reads this" />
      </label>
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="danger" disabled={why.trim().length < 3 || sending} icon={<OctagonX size={14} />}>Stop it</Button>
        <Button size="sm" variant="ghost" icon={<X size={14} />} onClick={() => setAsking(false)}>Keep it</Button>
      </div>
    </form>
  );
}
