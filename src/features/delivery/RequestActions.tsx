import { Loader2, MessageSquare, PauseCircle, PencilLine, PlayCircle, RotateCcw, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cancelRequest, changeRequest, commentOn, holdRequest, reopenRequest, type LiveRequest } from '../../integrations/deliveryApi';
import { Button } from '../../ui/Button';
import { Field, inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { Modal } from '../../ui/Modal';
import type { RequestHandle } from './useDelivery';

interface ActionProps {
  r: LiveRequest;
  sending: boolean;
  send: RequestHandle['send'];
}

/** A comment for the people and the agents on this request. It is written in Jira too. */
export function CommentBox({ r, sending, send }: ActionProps) {
  const [text, setText] = useState('');
  const post = () => void send(() => commentOn(r.id, text.trim()), { title: 'Comment added' }).then((ok) => ok && setText(''));
  return (
    <div className="space-y-2">
      <textarea className={cn(inputClass, 'min-h-[60px]')} value={text} maxLength={2000} disabled={sending} aria-label="Write a comment" placeholder="Write a comment. The agents read it on their next job." onChange={(e) => setText(e.target.value)} data-testid="live-comment" />
      <div className="flex justify-end">
        <Button size="sm" icon={<MessageSquare size={14} />} disabled={sending || text.trim().length < 2} onClick={post} data-testid="live-comment-send">Comment</Button>
      </div>
    </div>
  );
}

type Asking = 'hold' | 'cancel' | 'change' | null;

const ASK: Readonly<Record<Exclude<Asking, null>, { title: string; subtitle: string; label: string; button: string }>> = {
  hold: { title: 'Put this request on hold?', subtitle: 'Agents stop and nothing moves until someone resumes it.', label: 'Why? (optional)', button: 'Put on hold' },
  cancel: { title: 'Cancel this request?', subtitle: 'Agents stop and its Jira item is closed. The history stays, and it can be reopened.', label: 'Why?', button: 'Cancel the request' },
  change: { title: 'Change what was asked', subtitle: 'POA reads it again from the start and writes a new version of the BRD.', label: 'What is needed', button: 'Save and read again' },
};

function AskModal({ asking, onClose, r, sending, send }: ActionProps & { asking: Asking; onClose: () => void }) {
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  useEffect(() => {
    setText(asking === 'change' ? r.source : '');
    setTitle(r.title);
    // Filled once when it opens: a look at the server while someone types must not wipe their words.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asking]);
  const words = asking ? ASK[asking] : null;
  const same = title.trim() === r.title.trim() && text.trim() === r.source.trim();
  const ready = asking === 'hold' || (asking === 'cancel' && text.trim().length >= 3) || (asking === 'change' && !same && text.trim().length >= 20 && title.trim().length >= 3);
  const go = async () => {
    const done = asking === 'hold' ? await send(() => holdRequest(r.id, true, text.trim()), { title: 'On hold' })
      : asking === 'cancel' ? await send(() => cancelRequest(r.id, text.trim()), { title: 'Request cancelled' })
        : await send(() => changeRequest(r.id, title.trim(), text.trim()), (now) => ({ title: 'Saved', body: now.stage === 'analyse' ? 'POA is reading it again.' : 'It is on record. The approved work does not change.' }));
    if (done) onClose();
  };
  return (
    <Modal
      open={asking !== null}
      onClose={onClose}
      title={words?.title ?? ''}
      subtitle={words?.subtitle}
      size={asking === 'change' ? 'lg' : 'md'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Keep it as it is</Button>
          <Button variant={asking === 'cancel' ? 'danger' : 'primary'} disabled={sending || !ready} icon={sending ? <Loader2 size={15} className="animate-spin" /> : undefined} onClick={() => void go()} data-testid="live-ask-go">{words?.button}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {asking === 'change' && (
          <Field label="Name">
            <input className={inputClass} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
          </Field>
        )}
        <Field label={words?.label ?? ''} {...(asking === 'cancel' ? { hint: 'A few words. People see it in the activity and in Jira.' } : {})}>
          <textarea className={cn(inputClass, asking === 'change' ? 'min-h-[280px]' : 'min-h-[80px]')} value={text} maxLength={asking === 'change' ? 120_000 : 500} onChange={(e) => setText(e.target.value)} data-testid="live-ask-text" />
        </Field>
      </div>
    </Modal>
  );
}

/** What else this person may do with the request. Only what the server allows them is shown. */
export function RequestActions(p: ActionProps) {
  const { r, sending, send } = p;
  const [asking, setAsking] = useState<Asking>(null);
  return (
    <>
      {r.can.change && <Button size="sm" variant="ghost" icon={<PencilLine size={14} />} onClick={() => setAsking('change')} data-testid="live-change">Change what was asked</Button>}
      {r.can.hold && !r.onHold && <Button size="sm" variant="ghost" icon={<PauseCircle size={14} />} onClick={() => setAsking('hold')} data-testid="live-hold">Hold</Button>}
      {r.can.hold && r.onHold && <Button size="sm" variant="primary" disabled={sending} icon={<PlayCircle size={14} />} onClick={() => void send(() => holdRequest(r.id, false, ''), { title: 'Resumed' })} data-testid="live-resume">Resume</Button>}
      {r.can.cancel && <Button size="sm" variant="ghost" icon={<XCircle size={14} />} onClick={() => setAsking('cancel')} data-testid="live-cancel">Cancel</Button>}
      {r.can.reopen && <Button size="sm" variant="primary" disabled={sending} icon={<RotateCcw size={14} />} onClick={() => void send(() => reopenRequest(r.id), { title: 'Reopened' })} data-testid="live-reopen">Reopen</Button>}
      <AskModal {...p} asking={asking} onClose={() => setAsking(null)} />
    </>
  );
}
