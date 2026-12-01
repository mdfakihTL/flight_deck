import { motion } from 'framer-motion';
import { CheckCircle2, CircleDashed, CopyCheck, Link2, Send, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { Candidate, CandidateTag } from '../../../domain/types';
import { Badge, type Tone } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { cn } from '../../../ui/cn';

export const TAG_INFO: Record<CandidateTag, { label: string; tone: Tone; icon: typeof Sparkles; action: string }> = {
  new: { label: 'New', tone: 'accent', icon: Sparkles, action: 'Take it up' },
  partly: { label: 'Partly exists', tone: 'warn', icon: CircleDashed, action: 'Take up the new part' },
  requested: { label: 'Already asked for', tone: 'person', icon: Link2, action: 'Join that request' },
  exists: { label: 'Already exists', tone: 'good', icon: CopyCheck, action: 'Link sent to you' },
};

export interface CandidatePickerProps {
  candidates: Candidate[];
  /** The requester may tick; everyone else sees the list read-only. */
  canPick: boolean;
  onSubmit?: (pickedIds: string[]) => void;
  compact?: boolean;
}

/** H0: "We found N things in your message" — tick the ones to take up. Each gets its own case file. */
export function CandidatePicker({ candidates, canPick, onSubmit, compact }: CandidatePickerProps) {
  const [picked, setPicked] = useState<string[]>(() => candidates.filter((c) => c.picked && c.tag !== 'exists').map((c) => c.id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const filing = candidates.filter((c) => picked.includes(c.id) && (c.tag === 'new' || c.tag === 'partly')).length;
  const joining = candidates.filter((c) => picked.includes(c.id) && c.tag === 'requested').length;
  return (
    <div>
      <ul className="space-y-2">
        {candidates.map((c, i) => {
          const t = TAG_INFO[c.tag];
          const checked = picked.includes(c.id);
          const selectable = canPick && c.tag !== 'exists';
          return (
            <motion.li key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 * i }}>
              <label
                className={cn(
                  'flex items-start gap-3 rounded-2xl border p-3 transition-colors',
                  selectable ? 'cursor-pointer hover:border-line-2' : 'cursor-default',
                  checked ? 'border-[color-mix(in_srgb,var(--accent)_55%,transparent)] bg-accent-soft' : 'border-line bg-surface',
                )}
              >
                {selectable ? (
                  <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-(--accent)" checked={checked} onChange={() => toggle(c.id)} aria-label={`${t.action}: ${c.text}`} />
                ) : (
                  <t.icon size={17} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className={cn('font-semibold text-ink', compact ? 'text-[13.5px]' : 'text-[14.5px]')}>{c.text}</span>
                    <Badge tone={t.tone} icon={<t.icon size={11} />}>
                      {t.label}
                    </Badge>
                  </span>
                  <span className="mt-0.5 block text-[12.5px] text-muted">{c.evidence}</span>
                  {selectable && <span className="mt-1 block text-[12px] font-semibold text-ink-2">{checked ? `✓ ${t.action}` : t.action}</span>}
                </span>
              </label>
            </motion.li>
          );
        })}
      </ul>
      {canPick && onSubmit && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button variant="primary" icon={<Send size={15} />} onClick={() => onSubmit(picked)} disabled={picked.length === 0}>
            Submit {filing > 0 ? `${filing} new item${filing > 1 ? 's' : ''}` : 'my choice'}
          </Button>
          <span className="flex items-center gap-1.5 text-[12.5px] text-muted">
            <CheckCircle2 size={14} className="text-good" aria-hidden="true" />
            {filing} filed with its own case file{joining ? ` · ${joining} joined to existing requests` : ''}
          </span>
        </div>
      )}
    </div>
  );
}
