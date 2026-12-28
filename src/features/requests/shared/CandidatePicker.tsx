import { motion } from 'framer-motion';
import { CheckCircle2, CircleDashed, CopyCheck, Link2, Loader2, Send, Sparkles, X } from 'lucide-react';
import { useId, useState } from 'react';
import type { Candidate, CandidateTag } from '../../../domain/types';
import { Badge, type Tone } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { cn } from '../../../ui/cn';

export const TAG_INFO: Record<CandidateTag, { label: string; tone: Tone; icon: typeof Sparkles; action: string }> = {
  new: { label: 'New', tone: 'accent', icon: Sparkles, action: 'Take it up' },
  partly: { label: 'Partly exists', tone: 'warn', icon: CircleDashed, action: 'Take up the new part' },
  requested: { label: 'Already asked for', tone: 'person', icon: Link2, action: 'Join that request' },
  exists: { label: 'Already exists', tone: 'good', icon: CopyCheck, action: 'It is not enough: take it up anyway' },
};

export interface CandidatePickerProps {
  candidates: Candidate[];
  /** The requester may tick; everyone else sees the list read-only. */
  canPick: boolean;
  onSubmit?: (pickedIds: string[], together: boolean) => void;
  /** The server can take several needs up as one request. */
  canKeepTogether?: boolean;
  /** The choice is on its way. */
  sending?: boolean;
  compact?: boolean;
}

const WAYS = [
  { together: false, title: 'Separate requests', plain: 'Each gets its own case file and is approved on its own.' },
  { together: true, title: 'Keep together as one request', plain: 'For parts of one piece of work: one spec, one build, one review.' },
] as const;

/** Several needs are ticked: do they belong together? */
function OneOrMany({ together, onChange }: { together: boolean; onChange: (together: boolean) => void }) {
  const group = useId();
  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="How to take them up">
      {WAYS.map((w) => (
        <label key={w.title} className={cn('flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 transition-colors has-focus-visible:outline-2', w.together === together ? 'border-[color-mix(in_srgb,var(--accent)_55%,transparent)] bg-accent-soft' : 'border-line bg-surface hover:border-line-2')}>
          <input type="radio" name={group} className="mt-0.5 h-4 w-4 shrink-0 accent-(--accent)" checked={w.together === together} onChange={() => onChange(w.together)} />
          <span className="min-w-0">
            <span className="block text-[13.5px] font-bold text-ink">{w.title}</span>
            <span className="mt-0.5 block text-[12.5px] text-muted">{w.plain}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

/** H0: "We found N things in your message" — tick the ones to take up. Each gets its own case file. */
export function CandidatePicker({ candidates, canPick, onSubmit, canKeepTogether = false, sending = false, compact }: CandidatePickerProps) {
  const [picked, setPicked] = useState<string[]>(() => candidates.filter((c) => c.picked && c.tag !== 'exists').map((c) => c.id));
  /** Closing it without taking anything up asks once more. */
  const [closing, setClosing] = useState(false);
  const [asOne, setAsOne] = useState(false);
  const toggle = (id: string) => {
    setClosing(false);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  const filing = candidates.filter((c) => picked.includes(c.id) && c.tag !== 'requested').length;
  const several = canKeepTogether && filing > 1;
  const together = several && asOne;
  const joining = candidates.filter((c) => picked.includes(c.id) && c.tag === 'requested').length;
  return (
    <div>
      <ul className="space-y-2">
        {candidates.map((c, i) => {
          const t = TAG_INFO[c.tag];
          const checked = picked.includes(c.id);
          const selectable = canPick;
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
      {canPick && onSubmit && several && <OneOrMany together={asOne} onChange={setAsOne} />}
      {canPick && onSubmit && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {picked.length > 0 ? (
            <>
              <Button variant="primary" icon={sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} onClick={() => onSubmit(picked, together)} disabled={sending}>
                {together ? 'Submit as one request' : `Submit ${filing > 0 ? `${filing} item${filing > 1 ? 's' : ''}` : 'my choice'}`}
              </Button>
              <span className="flex items-center gap-1.5 text-[12.5px] text-muted">
                <CheckCircle2 size={14} className="text-good" aria-hidden="true" />
                {together ? `${filing} filed in this one case file` : `${filing} filed with its own case file`}
                {joining ? ` · ${joining} joined to existing requests` : ''}
              </span>
            </>
          ) : closing ? (
            <>
              <span className="w-full text-[13px] text-ink-2">Nothing is filed, and this request closes. What exists already stays linked in the case file.</span>
              <Button variant="primary" icon={sending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} onClick={() => onSubmit([], false)} disabled={sending}>
                Yes, close it
              </Button>
              <Button variant="ghost" icon={<X size={15} />} onClick={() => setClosing(false)}>
                Go back
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setClosing(true)}>
              Nothing to take up: close it
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
