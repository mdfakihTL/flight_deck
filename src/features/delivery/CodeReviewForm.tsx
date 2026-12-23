import { CheckCircle2, Loader2, PencilLine } from 'lucide-react';
import { useState } from 'react';
import { reviewProblem } from '../../domain/deliveryCode';
import type { LiveCode } from '../../integrations/deliveryApi';
import { decideCode } from '../../integrations/deliveryCodeApi';
import { Button } from '../../ui/Button';
import { Field, inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { Problem } from './bits';
import { ChoiceCards } from './ChoiceCards';
import type { RequestHandle } from './useDelivery';

type Review = 'approve' | 'changes';

/** A person's yes or no to one version of the code: the choice first, then the button that sends it. What the Testing agent found wrong is only passed over with a reason. */
export function CodeReviewForm({ id, c, sending, send }: { id: string; c: LiveCode; sending: boolean; send: RequestHandle['send'] }) {
  const [pick, setPick] = useState<Review | null>(null);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  const failed = c.verdict === 'fail';
  const approve = pick === 'approve';
  const go = async () => {
    const missing = reviewProblem(c.verdict, approve, note);
    setProblem(missing);
    if (missing) return;
    const ok = await send(
      () => decideCode(id, { ref: c.ref, version: c.version, approve, note: note.trim() }),
      approve ? { title: `The code for ${c.ref} is approved`, body: 'The story is done.' } : { title: 'Changes asked', body: 'The Coding agent writes a new version, and it comes back for a review.' },
    );
    if (ok) setNote('');
  };
  const label = !approve ? 'What should change?' : failed ? 'Why is it right as it is?' : 'Note (optional)';
  const hint = !approve ? undefined : failed ? 'The Testing agent found something wrong, so an approval needs your reason.' : 'Nobody changes the code because of it: for that, choose “Ask for changes”.';
  return (
    <div className="space-y-3 rounded-xl border border-line p-3.5" data-testid="code-review">
      <p className="text-[13.5px] font-semibold text-ink">Is this code right? Read it before you decide.</p>
      <ChoiceCards<Review>
        label={`Your review of the code for ${c.ref}`}
        value={pick}
        disabled={sending}
        onPick={(p) => { setPick(p); setProblem(''); }}
        choices={[
          { value: 'approve', title: 'Approve the code', detail: `${c.ref} is done.`, icon: <CheckCircle2 size={18} />, tone: 'good', testId: 'code-pick-approve' },
          { value: 'changes', title: 'Ask for changes', detail: 'You say what, and the Coding agent writes a new version.', icon: <PencilLine size={18} />, tone: 'warn', testId: 'code-pick-changes' },
        ]}
      />
      {pick && (
        <Field label={label} hint={hint}>
          <textarea className={cn(inputClass, 'min-h-[64px]')} value={note} maxLength={2000} disabled={sending} onChange={(e) => setNote(e.target.value)} data-testid="code-note" />
        </Field>
      )}
      {problem && <Problem>{problem}</Problem>}
      {pick && (
        <div className="flex justify-end">
          {approve
            ? <Button size="sm" variant="good" disabled={sending} icon={sending ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />} onClick={() => void go()} data-testid="code-approve">Approve the code</Button>
            : <Button size="sm" variant="primary" disabled={sending} icon={sending ? <Loader2 size={14} className="animate-spin" /> : <PencilLine size={14} />} onClick={() => void go()} data-testid="code-changes">Ask for these changes</Button>}
        </div>
      )}
    </div>
  );
}
