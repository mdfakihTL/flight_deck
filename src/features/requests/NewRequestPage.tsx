import { ArrowLeft, MessageSquarePlus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { NeedRole } from '../../components/RoleHints';
import { DEMO_DATA } from '../../config/demoData';
import { redactPII } from '../../domain/engine/capture';
import type { RequestItem } from '../../domain/types';
import { useActions, useCan, useRequest } from '../../store/hooks';
import { LinkButton } from '../../ui/Button';
import { PageHeader } from '../../ui/Layout';
import { CaptureForm, type CaptureDraft } from './capture/CaptureForm';
import { CaptureResult } from './capture/CaptureResult';
import { IntakeReading } from './capture/IntakeReading';
import { LivePreview } from './capture/LivePreview';

/** `id` is null while the message is still on its way. */
type Phase = { name: 'form' } | { name: 'reading'; id: string | null; redacted: number } | { name: 'result'; id: string };

const EMPTY: CaptureDraft = { text: '', channel: 'gchat', priority: 'normal', projects: [] };

/** Intake is through with it, or cannot go on without a person. The demo's Intake is done at once. */
const isRead = (r: RequestItem | undefined): boolean => DEMO_DATA || (r !== undefined && (r.stepId !== 'intake' || r.stepState === 'hold' || r.stepState === 'done'));

/** Capture: ask in plain words; Intake sorts it and asks you to pick what to take up (H0). */
export function NewRequestPage() {
  const canCreate = useCan('request.create');
  const { sendMessage } = useActions();
  const [draft, setDraft] = useState<CaptureDraft>(EMPTY);
  const [phase, setPhase] = useState<Phase>({ name: 'form' });
  const readingId = phase.name === 'reading' ? phase.id : null;
  const request = useRequest(readingId ?? undefined);

  const submit = async (): Promise<void> => {
    const redacted = redactPII(draft.text).hits.length;
    setPhase({ name: 'reading', id: null, redacted });
    const id = await sendMessage({ text: draft.text, channel: draft.channel, priority: draft.priority, projects: draft.projects });
    // Refused: the words are still in the form.
    setPhase(id ? { name: 'reading', id, redacted } : { name: 'form' });
  };
  const finishReading = useCallback(() => {
    if (readingId) setPhase({ name: 'result', id: readingId });
  }, [readingId]);
  const again = () => {
    setDraft(EMPTY);
    setPhase({ name: 'form' });
  };

  return (
    <>
      <LinkButton to="/requests" variant="ghost" size="sm" icon={<ArrowLeft size={14} />} className="mb-3 -ml-2">
        All requests
      </LinkButton>
      <PageHeader
        eyebrow="Capture"
        icon={<MessageSquarePlus size={14} />}
        title="Ask in plain words"
        lede="No forms to learn. Write the way you’d message a colleague. Intake removes personal data, splits your message into separate needs, checks what already exists, and asks you to pick."
      />
      {!canCreate ? (
        <NeedRole permission="request.create" why="Your role doesn’t raise requests." />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            {phase.name === 'form' && <CaptureForm draft={draft} onChange={setDraft} onSubmit={() => void submit()} />}
            {phase.name === 'reading' && <IntakeReading redacted={phase.redacted} ready={phase.id !== null && isRead(request)} onDone={finishReading} />}
            {phase.name === 'result' && <CaptureResult requestId={phase.id} onAgain={again} />}
          </div>
          <div className="min-w-0">
            <LivePreview text={draft.text} />
          </div>
        </div>
      )}
    </>
  );
}
