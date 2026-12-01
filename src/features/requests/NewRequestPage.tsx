import { ArrowLeft, MessageSquarePlus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { NeedRole } from '../../components/RoleHints';
import { redactPII } from '../../domain/engine/capture';
import { useActions, useCan } from '../../store/hooks';
import { LinkButton } from '../../ui/Button';
import { PageHeader } from '../../ui/Layout';
import { CaptureForm, type CaptureDraft } from './capture/CaptureForm';
import { CaptureResult } from './capture/CaptureResult';
import { IntakeReading } from './capture/IntakeReading';
import { LivePreview } from './capture/LivePreview';

type Phase = { name: 'form' } | { name: 'reading'; id: string; redacted: number } | { name: 'result'; id: string };

const EMPTY: CaptureDraft = { text: '', channel: 'gchat', priority: 'normal', projects: [] };

/** Capture: ask in plain words; Intake sorts it and asks you to pick what to take up (H0). */
export function NewRequestPage() {
  const canCreate = useCan('request.create');
  const { capture } = useActions();
  const [draft, setDraft] = useState<CaptureDraft>(EMPTY);
  const [phase, setPhase] = useState<Phase>({ name: 'form' });

  const submit = () => {
    const redacted = redactPII(draft.text).hits.length;
    const id = capture({ text: draft.text, channel: draft.channel, priority: draft.priority, projects: draft.projects });
    if (id) setPhase({ name: 'reading', id, redacted });
  };
  const readingId = phase.name === 'reading' ? phase.id : '';
  const finishReading = useCallback(() => setPhase({ name: 'result', id: readingId }), [readingId]);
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
            {phase.name === 'form' && <CaptureForm draft={draft} onChange={setDraft} onSubmit={submit} />}
            {phase.name === 'reading' && <IntakeReading redacted={phase.redacted} onDone={finishReading} />}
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
