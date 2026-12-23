import { Loader2, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NOW_ANCHOR } from '../../domain/delivery';
import { goBack, type BackStep, type LiveRequest } from '../../integrations/deliveryApi';
import { Button } from '../../ui/Button';
import { Field, inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { Modal } from '../../ui/Modal';
import { Stamp } from './bits';
import { ChoiceCards } from './ChoiceCards';
import type { RequestHandle } from './useDelivery';

interface GoBackProps {
  r: LiveRequest;
  sending: boolean;
  send: RequestHandle['send'];
}

const DID: Readonly<Record<BackStep['to'], string>> = { brd_review: 'approved the BRD', interview: 'confirmed the design decisions', design_review: 'approved the architecture', release: 'accepted the result' };
const WAITS: Readonly<Record<BackStep['to'], string>> = {
  brd_review: 'The BRD waits for a decision again.', interview: 'The design decisions wait to be confirmed again.', design_review: 'The architecture waits for a decision again.', release: 'The result waits to be accepted again.',
};
const MIN_WHY = 3;
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const Did = ({ step }: { step: BackStep }) => <>{step.by ?? 'Somebody'} {DID[step.to]}{step.at !== null && <> <Stamp at={step.at} /></>}</>;

function Listed({ title, items, none, testId }: { title: string; items: readonly string[]; none?: string; testId: string }) {
  if (items.length === 0 && !none) return null;
  return (
    <div data-testid={testId}>
      <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      {items.length === 0 ? <p className="mt-1 text-[13.5px] text-ink-2">{none}</p> : <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13.5px] text-ink-2">{items.map((t) => <li key={t} className="break-words">{capital(t)}</li>)}</ul>}
    </div>
  );
}

/** What going back does, in full, before anybody does it. */
function BackDetails({ r, step, why, sending, onWhy }: { r: LiveRequest; step: BackStep; why: string; sending: boolean; onWhy: (s: string) => void }) {
  return (
    <>
      <Listed title="What is set aside" items={step.drops} none="Nothing is lost." testId="back-drops" />
      <Listed title="What stays" items={step.keeps} testId="back-keeps" />
      {r.waiting.by === 'agent' && <p className="text-[13.5px] text-ink-2">The agent at work stops, and what it was making is not used.</p>}
      <Field label={step.needsReason ? 'Why?' : 'Why? (optional)'} hint={step.needsReason ? 'Other people’s work goes with it, so they hear why, here and in Jira.' : undefined}>
        <textarea className={cn(inputClass, 'min-h-[64px]')} value={why} maxLength={2000} disabled={sending} onChange={(e) => onWhy(e.target.value)} data-testid="back-why" />
      </Field>
    </>
  );
}

interface Asked {
  to: BackStep['to'];
  /** The newest line of the activity when the dialog opened. */
  seen: string;
}

/** When the dialog closes the keyboard goes on from the button that opened it, or from the request when that is gone. */
function useFocusBack(open: boolean) {
  const opener = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) (opener.current ?? document.getElementById(NOW_ANCHOR))?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);
  return opener;
}

interface DialogProps extends GoBackProps {
  open: boolean;
  asked: Asked;
  why: string;
  onWhy: (s: string) => void;
  onPick: (to: BackStep['to']) => void;
  onClose: () => void;
}

/** How far back, what that sets aside, and the one button that does it. It never swaps the step under somebody's hand. */
function BackDialog({ r, sending, send, open, asked, why, onWhy, onPick, onClose }: DialogProps) {
  // The step being sent: once it is done the request has no such step any more, and the dialog is not to say it moved on.
  const [going, setGoing] = useState<BackStep | null>(null);
  const step = going ?? r.back.find((b) => b.to === asked.to);
  const go = async (s: BackStep) => {
    setGoing(s);
    const ok = await send(() => goBack(r.id, { to: s.to, seen: asked.seen, note: why.trim() }), { title: 'Back a step', body: WAITS[s.to] });
    if (ok) onWhy('');
    // Refused: somebody was here meanwhile. The page behind it shows what they did.
    onClose();
    setGoing(null);
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<Undo2 size={18} />}
      title="Go back a step"
      subtitle={step && WAITS[step.to]}
      footer={!step ? <Button onClick={onClose}>Close</Button> : (
        <>
          <Button variant="ghost" onClick={onClose}>Never mind</Button>
          <Button variant="primary" disabled={sending || (step.needsReason && why.trim().length < MIN_WHY)} icon={sending ? <Loader2 size={15} className="animate-spin" /> : <Undo2 size={15} />} onClick={() => void go(step)} data-testid="back-go">Go back to “{step.label}”</Button>
        </>
      )}
    >
      {!step ? <p role="status" className="text-[14px] text-ink-2" data-testid="back-moved">This request moved on while you were looking, so this step back is not there any more. Close this and see where it is now.</p> : (
        <div className="space-y-4">
          {r.back.length > 1 && (
            <ChoiceCards
              label="How far back?"
              value={step.to}
              disabled={sending}
              onPick={onPick}
              choices={r.back.map((b) => ({ value: b.to, title: b.label, detail: <Did step={b} />, icon: <Undo2 size={17} />, tone: 'accent' as const }))}
            />
          )}
          <BackDetails r={r} step={step} why={why} sending={sending} onWhy={onWhy} />
        </div>
      )}
    </Modal>
  );
}

/** For a decision that was not meant: one quiet line, and a dialog that says what going back sets aside. */
export function GoBack({ r, sending, send }: GoBackProps) {
  // Kept after closing, so the dialog does not change while it fades out.
  const [asked, setAsked] = useState<Asked | null>(null);
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState('');
  const opener = useFocusBack(open);
  const nearest = r.back[0];
  const ask = (to: BackStep['to']) => {
    setAsked({ to, seen: String(Math.max(0, ...r.activity.map((l) => Number(l.id) || 0))) });
    setOpen(true);
  };
  return (
    <>
      {nearest && (
        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 text-[13px] text-muted" data-testid="live-back">
          <span className="min-w-0"><Did step={nearest} />. Not what was meant?</span>
          <Button ref={opener} size="sm" icon={<Undo2 size={14} />} disabled={sending} onClick={() => ask(nearest.to)} data-testid="live-back-open">Go back a step</Button>
        </div>
      )}
      {asked && <BackDialog r={r} sending={sending} send={send} asked={asked} open={open} why={why} onWhy={setWhy} onPick={(to) => setAsked({ ...asked, to })} onClose={() => setOpen(false)} />}
    </>
  );
}
