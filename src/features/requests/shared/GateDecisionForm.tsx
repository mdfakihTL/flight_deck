import { CheckCircle2, Circle, Hand, Loader2 } from 'lucide-react';
import { useId, useState } from 'react';
import { LevelBadge } from '../../../components/badges';
import { NeedRole, WallNotice } from '../../../components/RoleHints';
import { DEMO_DATA } from '../../../config/demoData';
import { checkGate } from '../../../domain/engine/gates';
import { stepById } from '../../../domain/pipeline';
import type { RequestItem, Role } from '../../../domain/types';
import { useActions, usePersona, useSending } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { PersonAvatar } from '../../../ui/Avatar';
import { Button } from '../../../ui/Button';
import { inputClass } from '../../../ui/Controls';
import { cn } from '../../../ui/cn';
import { BuildStrip } from './BuildStrip';
import { noteFor, OPTION_PLAIN } from './gateNotes';
import { NewPackages } from './NewPackages';
import { personName } from './requestHelpers';
import { SeriousFindings } from './SeriousFindings';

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

/** Two steps, so nobody approves by a slip: choose, then one button that says what it does. */
function Decide({ request, options, compact, onSend }: { request: RequestItem; options: readonly string[]; compact?: boolean; onSend: (choice: string, note: string) => void }) {
  const [choice, setChoice] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const sending = useSending(request.id);
  const group = useId();
  const go = options[0];
  const build = request.live?.build;
  const warnings = (request.live?.serious.length ?? 0) + (build?.state === 'failed' || build?.state === 'running' ? 1 : 0);
  const ask = choice ? noteFor(request.stepId, choice, !DEMO_DATA, warnings) : null;
  const missing = ask !== null && ask.needed && !ask.ok(note.trim());
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (choice && !missing && !sending) onSend(choice, note.trim());
      }}
    >
      <div className={cn('grid gap-2', options.length > 2 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')} role="radiogroup" aria-label="Your decision">
        {options.map((o) => {
          const on = choice === o;
          return (
            <label
              key={o}
              className={cn(
                'flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 transition-colors has-focus-visible:outline-2',
                on ? (o === go ? 'border-good bg-[color-mix(in_srgb,var(--good)_9%,var(--surface))]' : 'border-warn bg-[color-mix(in_srgb,var(--warn)_9%,var(--surface))]') : 'border-line bg-surface hover:border-line-2',
              )}
            >
              <input type="radio" name={group} className="mt-0.5 h-4 w-4 shrink-0 accent-(--accent)" checked={on} onChange={() => setChoice(o)} aria-label={o} />
              <span className="min-w-0">
                <span className="block text-[13.5px] font-bold text-ink">{o}</span>
                {!compact && OPTION_PLAIN[o] && <span className="mt-0.5 block text-[12.5px] text-muted">{OPTION_PLAIN[o]}</span>}
              </span>
            </label>
          );
        })}
      </div>
      {choice && (
        <div className="space-y-2.5">
          {ask && (
            <label className="block">
              <span className="mb-1 block text-[12.5px] font-semibold text-ink-2">{ask.label}</span>
              <input className={cn(inputClass, compact && 'py-1.5')} placeholder={ask.placeholder} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant={choice === go ? 'good' : 'primary'} size={compact ? 'sm' : 'md'} disabled={missing || sending} icon={sending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}>
              Confirm: {choice}
            </Button>
            {missing && <span className="text-[12.5px] text-muted">{ask?.missing}</span>}
          </div>
        </div>
      )}
    </form>
  );
}

/** A person decides at a gate (H1, H2, H4, H5, H6). Shows walls and who else may sign. */
export function GateDecisionForm({ request, onDone, compact }: GateDecisionFormProps) {
  const sim = useStore((s) => s.sim);
  const persona = usePersona();
  const { decideGate } = useActions();
  const step = stepById(request.stepId);
  const check = checkGate(sim, request, persona);
  const options = step.options ?? [];
  const go = options[0] ?? 'Approve';

  const send = (choice: string, note?: string) => {
    decideGate(request.id, choice, note || undefined);
    onDone?.();
  };

  const openRoles: Role[] = (step.signatures ?? []).filter((g) => !request.approvals.some((a) => a.signatureKey === g.key)).flatMap((g) => g.roles);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SignatureSlots request={request} />
        {step.gate === 'H6' && <LevelBadge level={3} showName />}
      </div>
      {step.gate === 'H4' && request.live?.build && <BuildStrip build={request.live.build} compact={compact} />}
      {step.gate === 'H4' && <SeriousFindings findings={request.live?.serious ?? []} compact={compact} />}
      {step.gate === 'H4' && <NewPackages packages={request.live?.packages ?? []} compact={compact} />}
      {/* A new visit to a gate starts with nothing chosen. */}
      {check.ok && <Decide key={`${request.stepId}-${request.stepStartedAt}-${persona.id}`} request={request} options={options} compact={compact} onSend={send} />}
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
