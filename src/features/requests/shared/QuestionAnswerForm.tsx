import { MessageCircleQuestion, Send } from 'lucide-react';
import { useState } from 'react';
import { NeedRole } from '../../../components/RoleHints';
import type { RequestItem } from '../../../domain/types';
import { useActions, useNames, usePersona } from '../../../store/hooks';
import { ActorAvatar } from '../../../ui/Avatar';
import { Button } from '../../../ui/Button';
import { inputClass } from '../../../ui/Controls';
import { TimeAgo } from '../../../ui/Layout';

/** An agent sent UNABLE: it asks a person instead of guessing. The request waits; others carry on. */
export function QuestionAnswerForm({ request }: { request: RequestItem }) {
  const persona = usePersona();
  const names = useNames();
  const { answerQuestion } = useActions();
  const [text, setText] = useState('');
  const q = request.question;
  if (!q) return null;
  const mine = persona.role === q.toRole;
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
          <p className="mt-1 text-[14.5px] font-semibold text-ink">{q.text}</p>
          <p className="mt-1 text-[12.5px] text-muted">It asked instead of guessing. This request waits; the agent carries on with other work.</p>
        </div>
      </div>
      {mine ? (
        <>
          {q.options && (
            <div className="flex flex-wrap gap-2">
              {q.options.map((o, i) => (
                <Button key={o} variant={i === 0 ? 'primary' : 'secondary'} className="h-auto! min-h-9 py-1.5 text-left whitespace-normal!" onClick={() => answerQuestion(request.id, o)}>
                  {o}
                </Button>
              ))}
            </div>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) {
                answerQuestion(request.id, text.trim());
                setText('');
              }
            }}
          >
            <input className={inputClass} placeholder="Or answer in your own words" value={text} onChange={(e) => setText(e.target.value)} aria-label="Your answer" />
            <Button type="submit" variant="secondary" icon={<Send size={14} />} disabled={!text.trim()}>
              Answer
            </Button>
          </form>
        </>
      ) : (
        <NeedRole roles={[q.toRole]} why={`This question was sent to the ${q.toRole.replace('_', ' ')}.`} />
      )}
    </div>
  );
}
