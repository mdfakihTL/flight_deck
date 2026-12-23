import { Check, Loader2, PencilLine, Send, Star } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { answersFrom, defaultPicks, setOther, togglePick, wordsAdd, type Picked, type Picks } from '../../domain/delivery';
import type { DesignDecision, GivenAnswer, LiveQuestion } from '../../integrations/deliveryApi';
import { useExpert } from '../../store/hooks';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { Problem } from './bits';
import { ChoiceCards } from './ChoiceCards';

export type SendAnswers = (answers: GivenAnswer[], assumeRest: boolean) => Promise<boolean>;

interface OneProps {
  q: LiveQuestion;
  n: number;
  picked: Picked;
  disabled: boolean;
  onPick: (label: string) => void;
  onOther: (text: string) => void;
}

function OneQuestion({ q, n, picked, disabled, onPick, onOther }: OneProps) {
  return (
    <fieldset className="min-w-0" data-testid="live-question">
      <legend className="text-[15px] font-semibold text-ink">{n}. {q.question}</legend>
      {q.why && <p className="mt-0.5 text-[13px] text-muted">{q.why}</p>}
      {q.multi && <p className="mt-0.5 text-[12.5px] text-muted">Pick any that apply.</p>}
      {q.options.length > 0 && (
        <div className="mt-2 grid gap-2 md:grid-cols-2" role={q.multi ? 'group' : 'radiogroup'} aria-label={q.question}>
          {q.options.map((o) => {
            const on = picked.selected.includes(o.label);
            return (
              <button
                key={o.label}
                type="button"
                role={q.multi ? 'checkbox' : 'radio'}
                aria-checked={on}
                disabled={disabled}
                onClick={() => onPick(o.label)}
                className={cn('flex gap-2.5 rounded-xl border p-3 text-left transition-colors disabled:opacity-60', on ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-2')}
              >
                <span className={cn('mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center border', q.multi ? 'rounded-md' : 'rounded-full', on ? 'border-accent bg-accent text-accent-ink' : 'border-line-2')}>
                  {on && <Check size={12} strokeWidth={3} />}
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-semibold text-ink">
                    {o.label}
                    {o.recommended && <Badge tone="good" icon={<Star size={11} />}>Recommended</Badge>}
                  </span>
                  {o.description && <span className="mt-0.5 block text-[12.5px] text-muted">{o.description}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <input
        className={cn(inputClass, 'mt-2')}
        value={picked.other}
        maxLength={2000}
        disabled={disabled}
        onChange={(e) => onOther(e.target.value)}
        placeholder={q.options.length === 0 ? 'Your answer' : q.multi ? 'Anything else (optional)' : q.mustPick ? 'Add words to your pick (optional)' : wordsAdd(q) ? 'Add words to your pick, or answer in your own words' : 'Or your own answer'}
        aria-label={`Your own answer: ${q.question}`}
      />
    </fieldset>
  );
}

const NOTHING: Picked = { selected: [], other: '' };

/** One round of an agent's questions. What the agent recommends is already picked; nothing is sent until the person presses. */
export function QuestionForm({ questions, design, sending, onSend }: { questions: readonly LiveQuestion[]; /** Design questions have a recommendation to fall back on. */ design: boolean; sending: boolean; onSend: SendAnswers }) {
  const roundKey = questions.map((q) => q.id).join();
  const [picks, setPicks] = useState<Picks>(() => defaultPicks(questions));
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    setPicks(defaultPicks(questions));
    setProblem(null);
    // A new round starts from its own recommendations; the same round looked at again keeps what the person picked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey]);

  const given = useMemo(() => answersFrom(questions, picks), [questions, picks]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (given.missing[0]) return setProblem(`Still to answer: ${given.missing[0].question}`);
    setProblem(null);
    void onSend(given.answers, false);
  };
  return (
    <form onSubmit={submit} className="space-y-6" data-testid="live-questions">
      {questions.map((q, i) => (
        <OneQuestion
          key={q.id}
          q={q}
          n={i + 1}
          picked={picks[q.id] ?? NOTHING}
          disabled={sending}
          onPick={(label) => setPicks((p) => togglePick(p, q.id, label, q.multi, wordsAdd(q)))}
          onOther={(text) => setPicks((p) => setOther(p, q.id, text, wordsAdd(q)))}
        />
      ))}
      {problem && <Problem>{problem}</Problem>}
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        {given.missing.length > 0 && (
          <Button variant="ghost" disabled={sending} onClick={() => void onSend(given.answers, true)} data-testid="live-assume">
            {design ? 'Use the recommendation for the rest' : 'I don’t know the rest: go on with assumptions'}
          </Button>
        )}
        <Button type="submit" variant="primary" disabled={sending} icon={sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} data-testid="live-send-answers">
          {sending ? 'Sending…' : 'Send answers'}
        </Button>
      </div>
    </form>
  );
}

const BY: Readonly<Record<DesignDecision['by'], string>> = { requirements: 'From the BRD or a standard', default: 'TLE’s usual choice', person: 'Decided by a person' };

/** The agent's own word for a decision this work does not need (flight_deck_backend src/delivery/architect.ts). */
const NOT_NEEDED = 'Not relevant';

/** The decisions that shape the design. Those that do not apply are one line, with the reasons a click away. */
export function DecisionList({ decisions }: { decisions: readonly DesignDecision[] }) {
  const expert = useExpert();
  const shaping = decisions.filter((d) => d.choice !== NOT_NEEDED);
  const rest = decisions.filter((d) => d.choice === NOT_NEEDED);
  return (
    <ul className="divide-y divide-line rounded-xl border border-line" data-testid="design-decisions">
      {shaping.map((d) => (
        <li key={d.id} className="grid gap-x-4 gap-y-0.5 px-3.5 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <span className="text-[13px] font-semibold text-muted">{d.name}</span>
          <span className="min-w-0">
            <span className="block text-[13.5px] font-semibold break-words text-ink">{d.choice}</span>
            {expert && d.why && <span className="block text-[12.5px] text-ink-2">{d.why}</span>}
            <span className="block text-[12px] text-faint">{d.person ? `Decided by ${d.person}` : BY[d.by]}</span>
          </span>
        </li>
      ))}
      {rest.length > 0 && (
        <li className="px-3.5 py-2.5" data-testid="decisions-not-needed">
          <details>
            <summary className="cursor-pointer text-[13px] text-ink-2"><span className="font-semibold text-muted">Does not apply here:</span> {rest.map((d) => d.name).join(', ')}</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[12.5px] text-ink-2">{rest.map((d) => <li key={d.id}><span className="font-semibold">{d.name}:</span> {d.why || 'No reason given.'}</li>)}</ul>
          </details>
        </li>
      )}
    </ul>
  );
}

type Reply = 'write' | 'change';

/** The readback: the agent writes nothing until a person has seen every decision and said yes. The choice comes first, then the button that sends it. */
export function ReadbackForm({ question, decisions, assumptions, sending, onSend }: { question: LiveQuestion; decisions: readonly DesignDecision[]; assumptions: readonly string[]; sending: boolean; onSend: SendAnswers }) {
  const [pick, setPick] = useState<Reply | null>(null);
  const [change, setChange] = useState('');
  const write = question.options.find((o) => o.recommended) ?? question.options[0];
  const fix = question.options.find((o) => o !== write);
  const reply = (label: string | undefined, other: string) => void onSend([{ questionId: question.id, selected: label ? [label] : [], other }], false).then((ok) => ok && setChange(''));
  return (
    <div className="space-y-4" data-testid="live-readback">
      <DecisionList decisions={decisions} />
      {assumptions.length > 0 && (
        <div>
          <h4 className="text-[13px] font-semibold text-ink">It assumes</h4>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-ink-2">{assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
        </div>
      )}
      <ChoiceCards<Reply>
        label="Are these decisions right?"
        value={pick}
        disabled={sending}
        onPick={setPick}
        choices={[
          { value: 'write', title: 'All of it is right', detail: 'The Architecture agent writes the document from these decisions.', icon: <Check size={19} />, tone: 'good', testId: 'live-readback-pick-write' },
          { value: 'change', title: 'Something is wrong', detail: 'You say what to change, and it reads everything back to you again.', icon: <PencilLine size={19} />, tone: 'warn', testId: 'live-readback-pick-change' },
        ]}
      />
      {pick === 'change' && (
        <label className="block">
          <span className="mb-1 block text-[13px] font-semibold text-ink-2">What should change?</span>
          <textarea className={cn(inputClass, 'min-h-[72px]')} value={change} maxLength={2000} disabled={sending} onChange={(e) => setChange(e.target.value)} placeholder="eg Keep the reminders in the alumni database, not a new one" />
        </label>
      )}
      {pick && (
        <div className="flex justify-end">
          {pick === 'write'
            ? <Button variant="good" disabled={sending} icon={sending ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} onClick={() => reply(write?.label, '')} data-testid="live-readback-write">Write the architecture</Button>
            : <Button variant="primary" disabled={sending || change.trim().length < 3} icon={sending ? <Loader2 size={15} className="animate-spin" /> : <PencilLine size={15} />} onClick={() => reply(fix?.label, change.trim())} data-testid="live-readback-change">Change this first</Button>}
        </div>
      )}
    </div>
  );
}
