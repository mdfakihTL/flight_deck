import { CheckCircle2, Circle, Hand } from 'lucide-react';
import { useState } from 'react';
import { LevelBadge } from '../../../components/badges';
import { NeedRole, WallNotice } from '../../../components/RoleHints';
import { checkGate } from '../../../domain/engine/gates';
import { stepById } from '../../../domain/pipeline';
import type { RequestItem, Role } from '../../../domain/types';
import { useActions, usePersona } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { PersonAvatar } from '../../../ui/Avatar';
import { Button } from '../../../ui/Button';
import { inputClass } from '../../../ui/Controls';
import { cn } from '../../../ui/cn';
import { personName } from './requestHelpers';

/** Options that send work back or stop it get a quieter button and invite a note. */
const STOP_WORDS = /changes|close|merge|problem|not yet|not now/i;

/** Signature slots for the current gate: who has signed, who is still needed. */
export function SignatureSlots({ request }: { request: RequestItem }) {
  const step = stepById(request.stepId);
  if (!step.signatures) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Signatures">
      {step.signatures.map((g) => {
        const a = request.approvals.find((x) => x.signatureKey === g.key);
        return (
          <li key={g.key} className={cn('flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[12.5px]', a ? 'border-[color-mix(in_srgb,var(--good)_45%,transparent)] bg-[color-mix(in_srgb,var(--good)_8%,var(--surface))]' : 'border-dashed border-line-2 bg-surface')}>
            {a ? <PersonAvatar id={a.personaId} size="xs" /> : <Circle size={14} className="text-faint" aria-hidden="true" />}
            <span className="font-semibold text-ink">{g.label}</span>
            <span className="text-muted">{a ? `${personName(a.personaId).split(' ')[0]} signed` : 'waiting'}</span>
            {a && <CheckCircle2 size={13} className="text-good" aria-label="signed" />}
          </li>
        );
      })}
    </ul>
  );
}

export interface GateDecisionFormProps {
  request: RequestItem;
  /** Called after a decision is sent (eg to collapse a card). */
  onDone?: () => void;
  compact?: boolean;
}

/** A person decides at a gate (H1, H2, H4, H5, H6). Shows walls and who else may sign. */
export function GateDecisionForm({ request, onDone, compact }: GateDecisionFormProps) {
  const sim = useStore((s) => s.sim);
  const persona = usePersona();
  const { decideGate } = useActions();
  const [note, setNote] = useState('');
  const step = stepById(request.stepId);
  const check = checkGate(sim, request, persona);
  const options = step.options ?? [];
  const go = options[0] ?? 'Approve';

  const send = (choice: string) => {
    decideGate(request.id, choice, note.trim() || undefined);
    setNote('');
    onDone?.();
  };

  const openRoles: Role[] = (step.signatures ?? []).filter((g) => !request.approvals.some((a) => a.signatureKey === g.key)).flatMap((g) => g.roles);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SignatureSlots request={request} />
        {step.gate === 'H6' && <LevelBadge level={3} showName />}
      </div>
      {check.ok && (
        <>
          <label className="block">
            <span className="sr-only">Note for the case file (optional)</span>
            <input className={cn(inputClass, compact && 'py-1.5')} placeholder="Add a note for the case file (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            {options.map((o) => (
              <Button key={o} variant={o === go ? 'primary' : 'secondary'} size={compact ? 'sm' : 'md'} icon={o === go ? <CheckCircle2 size={15} /> : undefined} onClick={() => send(o)} className={cn(STOP_WORDS.test(o) && o !== go && 'text-ink-2')}>
                {o}
              </Button>
            ))}
          </div>
        </>
      )}
      {!check.ok && check.selfBlock && (
        <div className="space-y-2">
          <WallNotice reason={check.reason ?? 'Nobody approves their own work.'} />
          <Button variant="secondary" size="sm" icon={<Hand size={14} />} onClick={() => send(go)}>
            Try to approve it anyway
          </Button>
        </div>
      )}
      {!check.ok && !check.selfBlock && <NeedRole roles={Array.from(new Set(openRoles))} why={check.reason} />}
    </div>
  );
}
