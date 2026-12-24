import { Loader2, MessageCircleQuestion, Send } from 'lucide-react';
import { useId, useState } from 'react';
import { NeedRole } from '../../../components/RoleHints';
import type { AgentQuestion, RequestItem } from '../../../domain/types';
import { useActions, useNames, usePersona, useSending } from '../../../store/hooks';
import { ActorAvatar } from '../../../ui/Avatar';
import { Button } from '../../../ui/Button';
import { cn } from '../../../ui/cn';
import { inputClass } from '../../../ui/Controls';
import { TimeAgo } from '../../../ui/Layout';
import { mayAnswer } from './mayAnswer';

/** The choice of somebody none of the options fits. */
const OWN_WORDS = 'In my own words';

/** Two steps, so nobody answers by a slip: choose or write, then one button that says what is sent. */
function Answer({ request, question: q }: { request: RequestItem; question: AgentQuestion }) {
  const { answerQuestion } = useActions();
  const sending = useSending(request.id);
  const [choice, setChoice] = useState<string | null>(null);
  const [text, setText] = useState('');
  const group = useId();
  const words = text.trim();
  // Flight Control acts on these itself, so one of them has to be picked; words can go with it.
  const options = q.options ?? [];
  const cards = options.length === 0 || q.fixed ? options : [...options, OWN_WORDS];
  const picked = choice !== null && choice !== OWN_WORDS;
  const said = picked ? (words ? `${choice}. ${words}` : choice) : words;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (said && !sending) answerQuestion(request.id, said);
      }}
    >
      {cards.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Your answer">
          {cards.map((o) => (
            <label key={o} className={cn('flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 transition-colors has-focus-visible:outline-2', choice === o ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-2')}>
              <input type="radio" name={group} className="mt-0.5 h-4 w-4 shrink-0 accent-(--accent)" checked={choice === o} onChange={() => setChoice(o)} aria-label={o} />
              <span className="min-w-0 text-[13.5px] font-bold break-words text-ink">{o}</span>
            </label>
          ))}
        </div>
      )}
      {(choice !== null || cards.length === 0) && (
        <input className={inputClass} placeholder={picked ? 'Add a word about it (optional)' : 'Answer in your own words'} value={text} onChange={(e) => setText(e.target.value)} aria-label={picked ? 'A word about it' : 'Your answer in your own words'} />
      )}
      {said && (
        <Button type="submit" variant="primary" className="h-auto! min-h-9 py-1.5 text-left whitespace-normal!" icon={sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} disabled={sending}>
          {picked ? `Send: ${choice}` : 'Send my answer'}
        </Button>
      )}
    </form>
  );
}

/** An agent sent UNABLE: it asks a person instead of guessing. The request waits; others carry on. */
export function QuestionAnswerForm({ request }: { request: RequestItem }) {
  const persona = usePersona();
  const names = useNames();
  const q = request.question;
  if (!q) return null;
  const mine = mayAnswer(request, persona);
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--serious)_45%,transparent)] bg-[color-mix(in_srgb,var(--serious)_8%,var(--surface))] p-3">
        <ActorAvatar id={q.fromAgentId} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            <MessageCircleQuestion size={14} className="text-serious" aria-hidden="true" />
            <span className="font-semibold text-ink-2">{names[q.fromAgentId] ?? q.fromAgentId} asks</span>
            <TimeAgo at={q.askedAt} />
          </div>
          <p className="mt-1 text-[14.5px] font-semibold break-words text-ink">{q.text}</p>
          {q.why && <p className="mt-1 text-[13px] text-ink-2">{q.why}</p>}
          <p className="mt-1 text-[12.5px] text-muted">It asked instead of guessing. This request waits; the agent carries on with other work.</p>
        </div>
      </div>
      {mine ? (
        <Answer key={`${q.askedAt}-${persona.id}`} request={request} question={q} />
      ) : (
        <NeedRole roles={[q.toRole]} why={q.toRole === 'requester' ? 'This question was sent to the person who asked.' : `This question was sent to the ${q.toRole.replace(/_/g, ' ')}.`} />
      )}
    </div>
  );
}
