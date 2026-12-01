import { Lock, Send, Wand2 } from 'lucide-react';
import { PROJECTS } from '../../../data/org';
import { eraPhase } from '../../../domain/era';
import { CHANNELS } from '../../../domain/pipeline';
import type { Channel, Priority } from '../../../domain/types';
import { useEra } from '../../../store/hooks';
import { Button } from '../../../ui/Button';
import { Card } from '../../../ui/Card';
import { Segmented } from '../../../ui/Controls';
import { cn } from '../../../ui/cn';
import { Icon } from '../../../ui/Icon';
import { Tip } from '../../../ui/Layout';
import { EXAMPLES } from './examples';

export interface CaptureDraft {
  text: string;
  channel: Channel;
  priority: Priority;
  projects: string[];
}

const WAYS_IN: Channel[] = ['email', 'gchat', 'request_app', 'meeting_notes', 'mochi'];

function ChannelPicker({ value, onChange }: { value: Channel; onChange: (c: Channel) => void }) {
  const era = useEra();
  const mochiReady = eraPhase(era) >= 3;
  return (
    <div role="radiogroup" aria-label="Where you are writing from" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {WAYS_IN.map((c) => {
        const info = CHANNELS[c];
        const disabled = c === 'mochi' && !mochiReady;
        const active = value === c;
        const btn = (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(c)}
            className={cn(
              'flex w-full flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-[12.5px] font-semibold transition-colors',
              active ? 'border-[color-mix(in_srgb,var(--accent)_60%,transparent)] bg-accent-soft text-ink' : 'border-line bg-surface text-ink-2 hover:border-line-2',
              disabled && 'cursor-not-allowed opacity-50',
            )}
          >
            {disabled ? <Lock size={18} aria-hidden="true" /> : <Icon name={info.icon} size={18} />}
            {info.label}
            {disabled && <span className="text-[10.5px] font-medium text-muted">joins in Phase 3</span>}
          </button>
        );
        return disabled ? (
          <Tip key={c} text="Mochi becomes a front door in Phase 3: it hands change requests to Intake with the conversation summary.">
            {btn}
          </Tip>
        ) : (
          btn
        );
      })}
    </div>
  );
}

export interface CaptureFormProps {
  draft: CaptureDraft;
  onChange: (d: CaptureDraft) => void;
  onSubmit: () => void;
  busy?: boolean;
}

/** Ask in plain words, the way you'd message a colleague. */
export function CaptureForm({ draft, onChange, onSubmit, busy }: CaptureFormProps) {
  const toggleProject = (id: string) => onChange({ ...draft, projects: draft.projects.includes(id) ? draft.projects.filter((p) => p !== id) : [...draft.projects, id] });
  return (
    <Card>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.text.trim()) onSubmit();
        }}
      >
        <div>
          <div className="mb-2 text-[13px] font-bold text-ink-2">Where are you writing from?</div>
          <ChannelPicker value={draft.channel} onChange={(channel) => onChange({ ...draft, channel })} />
          <p className="mt-1.5 text-[12px] text-muted">Every way in lands in the same pipeline. Items filed straight in TDRF or JIRA join it too.</p>
        </div>
        <label className="block">
          <span className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-ink-2">What do you need?</span>
            <span className="flex flex-wrap gap-1.5">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onChange({ text: ex.text, channel: ex.channel, priority: ex.priority, projects: ex.projects })}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[12px] font-semibold text-ink-2 hover:border-accent hover:text-ink"
                >
                  <Wand2 size={11} aria-hidden="true" />
                  {ex.label}
                </button>
              ))}
            </span>
          </span>
          <textarea
            value={draft.text}
            onChange={(e) => onChange({ ...draft, text: e.target.value })}
            rows={7}
            placeholder="Write it the way you’d message a colleague. Several asks in one message are fine: Intake will split them."
            className="w-full resize-y rounded-2xl border border-line-2 bg-surface p-4 text-[15px] leading-relaxed text-ink placeholder:text-faint focus:border-accent focus:outline-none"
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
          <div>
            <div className="mb-2 text-[13px] font-bold text-ink-2">How urgent?</div>
            <Segmented<Priority>
              label="Priority"
              value={draft.priority}
              onChange={(priority) => onChange({ ...draft, priority })}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'normal', label: 'Normal' },
                { value: 'high', label: 'High' },
                { value: 'urgent', label: 'Urgent' },
              ]}
            />
          </div>
          <div>
            <div className="mb-2 text-[13px] font-bold text-ink-2">Which app? (optional)</div>
            <div className="flex flex-wrap gap-1.5">
              {PROJECTS.map((p) => {
                const on = draft.projects.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleProject(p.id)}
                    className={cn('rounded-full border px-3 py-1 text-[12.5px] font-semibold transition-colors', on ? 'border-[color-mix(in_srgb,var(--accent)_55%,transparent)] bg-accent-soft text-ink' : 'border-line bg-surface text-ink-2 hover:border-line-2')}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <Button type="submit" variant="primary" size="lg" icon={<Send size={16} />} disabled={!draft.text.trim() || busy}>
            Send to Intake
          </Button>
          <span className="text-[12.5px] text-muted">Intake never files anything you haven’t confirmed.</span>
        </div>
      </form>
    </Card>
  );
}
