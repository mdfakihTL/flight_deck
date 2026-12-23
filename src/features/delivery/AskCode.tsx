import { Bot, Loader2 } from 'lucide-react';
import { useId, useState } from 'react';
import { withoutRepository } from '../../domain/codePlace';
import type { LiveRequest } from '../../integrations/deliveryApi';
import { askForCode } from '../../integrations/deliveryCodeApi';
import { Button } from '../../ui/Button';
import { inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import type { RequestHandle } from './useDelivery';

interface AskCodeProps {
  id: string;
  /** The stories it is asked for: one, or every open one. */
  refs: readonly string[];
  label: string;
  sending: boolean;
  send: RequestHandle['send'];
  testId: string;
}

const NEXT = 'It writes the code, the Testing agent reads it against the hidden tests, and then a developer or a tech lead reviews it.';

/** One button to ask the Coding agent. A note is there for who wants to add one. */
export function AskCode({ id, refs, label, sending, send, testId }: AskCodeProps) {
  const [noting, setNoting] = useState(false);
  const [note, setNote] = useState('');
  const noteId = useId();
  const ask = async () => {
    const ok = await send(() => askForCode(id, refs, note.trim()), { title: refs.length === 1 ? `The Coding agent has ${refs[0]}` : `The Coding agent has ${refs.length} stories`, body: NEXT });
    if (!ok) return;
    setNote('');
    setNoting(false);
  };
  return (
    <div className="space-y-2">
      {noting && (
        <div>
          <label htmlFor={noteId} className="mb-1 block text-[13px] font-semibold text-ink-2">A note for the Coding agent (optional)</label>
          <textarea id={noteId} className={cn(inputClass, 'min-h-[64px]')} value={note} maxLength={2000} disabled={sending} placeholder="eg Use the table we already have for events." onChange={(e) => setNote(e.target.value)} data-testid={`${testId}-note`} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="accent" disabled={sending} icon={sending ? <Loader2 size={14} className="animate-spin" /> : <Bot size={14} />} onClick={() => void ask()} data-testid={testId}>{label}</Button>
        {!noting && <Button size="sm" variant="ghost" disabled={sending} onClick={() => setNoting(true)} data-testid={`${testId}-add-note`}>Add a note</Button>}
      </div>
    </div>
  );
}

/** Said to whoever sees code, so nobody thinks that the agent knows the project when it does not. */
export function NoRepository({ r }: { r: Pick<LiveRequest, 'repository' | 'codePlace'> }) {
  const text = withoutRepository(r.repository, r.codePlace);
  return text === null ? null : <p className="text-[12.5px] text-muted" data-testid="live-no-repository">{text}</p>;
}
