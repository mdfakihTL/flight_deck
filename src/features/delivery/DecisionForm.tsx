import { CheckCircle2, Loader2, PencilLine } from 'lucide-react';
import { useState } from 'react';
import { decideRequest, type LiveDoc, type LiveRequest } from '../../integrations/deliveryApi';
import { Button } from '../../ui/Button';
import { Field, inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { Problem } from './bits';
import { ChoiceCards } from './ChoiceCards';
import type { RequestHandle } from './useDelivery';

type Decision = 'approve' | 'changes';

interface DecisionProps {
  r: LiveRequest;
  doc: LiveDoc;
  /** A newer version arrived while the page was open, and it was not opened yet. */
  unseen: boolean;
  sending: boolean;
  send: RequestHandle['send'];
  onRead: (d: LiveDoc) => void;
}

const MIN_WORDS = 3;

function ReadFirst({ doc, name, unseen, onRead }: Pick<DecisionProps, 'doc' | 'unseen' | 'onRead'> & { name: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 px-4 py-3">
      <span className="min-w-0 flex-1 text-[14px] text-ink-2" {...(unseen ? { role: 'status' } : {})} data-testid="live-which">
        {unseen ? <><strong className="text-ink">Version {doc.version} of the {name} is new</strong> since you opened this page. Read it before you approve.</> : `Read version ${doc.version} of the ${name} before you decide.`}
      </span>
      <Button variant="accent" size="sm" onClick={() => onRead(doc)}>Read the {name}</Button>
    </div>
  );
}

function DesignFirst({ r, design, sending, onChange }: { r: LiveRequest; design: boolean; sending: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex items-start gap-2.5 text-[13.5px] text-ink-2">
      <input type="checkbox" className="mt-1" checked={design} disabled={sending} onChange={(e) => onChange(e.target.checked)} data-testid="live-needs-design" />
      <span>
        <span className="font-semibold text-ink">Design the architecture first</span>
        <span className="block text-[12.5px] text-muted">{r.needsDesign === false ? 'POA thinks this is small enough to go straight to stories.' : 'POA thinks this changes data, services or repositories, so a tech lead should approve a design.'}</span>
      </span>
    </label>
  );
}

/**
 * Yes, or no with the reason, for the newest version. First the choice, then one button that says what it does. When a
 * newer version arrives while the page is open, it has to be opened before it can be approved: nobody approves words
 * they have not seen.
 */
export function DecisionForm({ r, doc, unseen, sending, send, onRead }: DecisionProps) {
  const isBrd = doc.kind === 'brd';
  const name = isBrd ? 'BRD' : 'architecture';
  const [picked, setPicked] = useState<{ decision: Decision; version: number } | null>(null);
  const [note, setNote] = useState('');
  const [choice, setChoice] = useState<boolean | null>(null);
  const [problem, setProblem] = useState('');
  const suggested = r.needsDesign ?? true;
  const design = choice ?? suggested;
  const next = isBrd && design ? 'The Architecture agent starts on the design.' : 'POA splits it into stories.';
  // A yes is for the version it was chosen on. The words that were typed stay.
  const pick = picked && (picked.decision === 'changes' || picked.version === doc.version) ? picked.decision : null;
  const approve = pick === 'approve';

  const go = async () => {
    if (!approve && note.trim().length < MIN_WORDS) return setProblem('Say what to change. The agent works from your words.');
    setProblem('');
    const overrule = isBrd && approve && design !== suggested;
    const ok = await send(
      () => decideRequest(r.id, { doc: isBrd ? 'brd' : 'architecture', version: doc.version, approve, note: note.trim(), ...(overrule ? { needsDesign: design } : {}) }),
      approve
        ? { title: `${isBrd ? 'BRD' : 'Architecture'} approved`, body: `${next} Not what you meant? Go back a step on this page.` }
        : { title: 'Changes asked', body: 'The agent writes a new version and it comes back for approval.' },
    );
    if (ok) setNote('');
  };
  return (
    <div className="space-y-4" data-testid="live-decide">
      <ReadFirst doc={doc} name={name} unseen={unseen} onRead={onRead} />
      <ChoiceCards<Decision>
        label={`Your decision on the ${name}`}
        value={pick}
        disabled={sending}
        onPick={(decision) => { setPicked({ decision, version: doc.version }); setProblem(''); }}
        choices={[
          { value: 'approve', title: `Approve the ${name}`, detail: `It is right as it is. ${next}`, icon: <CheckCircle2 size={19} />, tone: 'good', testId: 'live-pick-approve' },
          { value: 'changes', title: 'Ask for changes', detail: 'Something should be different. You say what, and a new version comes back to you.', icon: <PencilLine size={19} />, tone: 'warn', testId: 'live-pick-changes' },
        ]}
      />
      {approve && isBrd && <DesignFirst r={r} design={design} sending={sending} onChange={setChoice} />}
      {pick && (
        <Field label={approve ? 'Note (optional)' : 'What should change?'} hint={approve ? `Kept in the activity. Nobody changes the ${name} because of it: for that, choose “Ask for changes”.` : undefined}>
          <textarea className={cn(inputClass, approve ? 'min-h-[52px]' : 'min-h-[88px]')} value={note} maxLength={4000} disabled={sending} onChange={(e) => setNote(e.target.value)} data-testid="live-note" />
        </Field>
      )}
      {problem && <Problem>{problem}</Problem>}
      {pick && (
        <div className="flex justify-end">
          {approve
            ? <Button variant="good" disabled={sending || unseen} icon={sending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} onClick={() => void go()} data-testid="live-approve">Approve the {name}</Button>
            : <Button variant="primary" disabled={sending} icon={sending ? <Loader2 size={15} className="animate-spin" /> : <PencilLine size={15} />} onClick={() => void go()} data-testid="live-changes">Ask for these changes</Button>}
        </div>
      )}
    </div>
  );
}
