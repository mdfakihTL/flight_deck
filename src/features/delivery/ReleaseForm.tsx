import { CheckCircle2, Loader2, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { MIN_CHANGE, releaseView } from '../../domain/deliveryCode';
import type { LiveDoc, LiveRequest } from '../../integrations/deliveryApi';
import { decideRelease } from '../../integrations/deliveryCodeApi';
import { Button } from '../../ui/Button';
import { Field, inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { Problem, Stamp } from './bits';
import { ChoiceCards } from './ChoiceCards';
import type { RequestHandle } from './useDelivery';

interface ReleaseProps {
  r: LiveRequest;
  sending: boolean;
  send: RequestHandle['send'];
  onRead: (d: LiveDoc) => void;
}

/** How the smoke tests went, in one sentence. A failed one stops the acceptance. */
function SmokeLine({ r }: { r: LiveRequest }) {
  const { failedSites, smoke } = releaseView(r);
  const failed = failedSites.length > 0;
  return (
    <p className={cn('break-words', failed && 'font-semibold text-bad-ink')} data-testid="release-smoke">
      {failed
        ? `The last smoke test of ${failedSites.join(' and ')} failed. Fix what it found and run it again before you accept this.`
        : smoke ? <>The last smoke test passed <Stamp at={smoke.at} />.</> : 'No smoke test was run from FlightDeck since this came to QA.'}
    </p>
  );
}

/** How to accept it: the steps from the test plan, both plans to open, and how the last smoke test went. */
function HowTo({ r, onRead }: Pick<ReleaseProps, 'r' | 'onRead'>) {
  const { testPlan, releasePlan } = releaseView(r);
  const steps = testPlan?.meta.uat ?? [];
  return (
    <div className="space-y-3 rounded-xl bg-surface-2 px-4 py-3 text-[13.5px] text-ink-2" data-testid="release-how">
      {steps.length > 0 ? (
        <div>
          <p className="font-semibold text-ink">How to accept it</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">{steps.map((t) => <li key={t} className="break-words">{t}</li>)}</ol>
        </div>
      ) : (
        <p>Try the result yourself against what the BRD promises, then decide.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {testPlan && <Button size="sm" onClick={() => onRead(testPlan)} data-testid="release-read-test-plan">Read the test plan</Button>}
        {releasePlan && <Button size="sm" onClick={() => onRead(releasePlan)} data-testid="release-read-release-plan">Read the release plan</Button>}
      </div>
      <SmokeLine r={r} />
    </div>
  );
}

function PickStories({ r, picked, disabled, onToggle }: { r: LiveRequest; picked: readonly string[]; disabled: boolean; onToggle: (ref: string) => void }) {
  return (
    <fieldset data-testid="release-stories">
      <legend className="mb-1 text-[13px] font-semibold text-ink-2">Which stories go back to the build?</legend>
      <div className="space-y-1.5">
        {releaseView(r).stories.map((s) => (
          <label key={s.ref} className="flex items-start gap-2.5 rounded-lg border border-line px-3 py-2 text-[13.5px] text-ink-2">
            <input type="checkbox" className="mt-1" checked={picked.includes(s.ref)} disabled={disabled} onChange={() => onToggle(s.ref)} data-testid={`release-story-${s.ref}`} />
            <span className="min-w-0 break-words"><strong className="text-ink">{s.ref}</strong> {s.title}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type Outcome = 'accept' | 'back';

/** The last gate. QA accepts the result, or sends chosen stories back with the reason: the choice first, then the button that sends it. */
export function ReleaseForm({ r, sending, send, onRead }: ReleaseProps) {
  const [pick, setPick] = useState<Outcome | null>(null);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  const { releasePlan, failedSites } = releaseView(r);
  const failed = failedSites.length > 0;
  const approve = pick === 'accept';
  const toggle = (ref: string) => setPicked((all) => (all.includes(ref) ? all.filter((x) => x !== ref) : [...all, ref]));
  const decide = async () => {
    const missing = approve ? '' : picked.length === 0 ? 'Choose at least one story to send back.' : note.trim().length < MIN_CHANGE ? 'Say what is not right. The team works from your words.' : '';
    setProblem(missing);
    if (missing) return;
    await send(
      () => decideRelease(r.id, { version: releasePlan?.version ?? 0, approve, note: note.trim(), reopen: approve ? [] : picked, since: r.waiting.since }),
      approve ? { title: 'Accepted', body: 'This request is complete. The release plan says how to put it live.' } : { title: 'Sent back to the build', body: `${picked.join(', ')} ${picked.length === 1 ? 'is' : 'are'} open again. It comes back here when every story is done.` },
    );
  };
  return (
    <div className="space-y-4" data-testid="release-decide">
      <HowTo r={r} onRead={onRead} />
      <ChoiceCards<Outcome>
        label="Your decision on the result"
        value={pick}
        disabled={sending}
        onPick={(p) => { setPick(p); setProblem(''); }}
        choices={[
          { value: 'accept', title: 'Accept the result', detail: failed ? 'Not yet: the last smoke test failed.' : 'It does what the BRD promises. This request is then complete.', icon: <CheckCircle2 size={19} />, tone: 'good', disabled: failed, testId: 'release-pick-accept' },
          { value: 'back', title: 'Something is not right', detail: 'You say which stories go back to the build, and why.', icon: <Undo2 size={19} />, tone: 'warn', testId: 'release-back' },
        ]}
      />
      {pick === 'back' && <PickStories r={r} picked={picked} disabled={sending} onToggle={toggle} />}
      {pick && (
        <Field label={approve ? 'Note (optional)' : 'What is not right?'}>
          <textarea className={cn(inputClass, 'min-h-[72px]')} value={note} maxLength={2000} disabled={sending} onChange={(e) => setNote(e.target.value)} data-testid="release-note" />
        </Field>
      )}
      {problem && <Problem>{problem}</Problem>}
      {pick && (
        <div className="flex justify-end">
          {approve
            ? <Button variant="good" disabled={sending || failed} icon={sending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} onClick={() => void decide()} data-testid="release-accept">Accept the result</Button>
            : <Button variant="primary" disabled={sending} icon={sending ? <Loader2 size={15} className="animate-spin" /> : <Undo2 size={15} />} onClick={() => void decide()} data-testid="release-send-back">Send back to the build</Button>}
        </div>
      )}
    </div>
  );
}
