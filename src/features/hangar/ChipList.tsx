import { AnimatePresence, motion } from 'framer-motion';
import { Plus, X } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '../../ui/Button';
import { inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';

export interface ChipListProps {
  label: string;
  hint?: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
  suggestions?: string[];
  /** 'never' chips are drawn as warnings. */
  tone?: 'neutral' | 'never';
  required?: boolean;
}

/** An editable list of short phrases: type and press Enter, or tap a suggestion. */
export function ChipList({ label, hint, values, onChange, placeholder, suggestions = [], tone = 'neutral', required }: ChipListProps) {
  const id = useId();
  const [text, setText] = useState('');
  const add = (raw: string) => {
    const v = raw.trim();
    if (!v || values.some((x) => x.toLowerCase() === v.toLowerCase())) return;
    onChange([...values, v]);
    setText('');
  };
  const remove = (v: string) => onChange(values.filter((x) => x !== v));
  const unused = suggestions.filter((s) => !values.includes(s));
  const missing = required && values.length === 0;
  return (
    <div>
      <label htmlFor={id} className="mb-1 flex items-center gap-2 text-[13px] font-semibold text-ink-2">
        {label}
        {required && <span className={cn('text-[11.5px] font-bold', missing ? 'text-bad-ink' : 'text-faint')}>required</span>}
      </label>
      {hint && <p className="mb-2 text-[12.5px] text-muted">{hint}</p>}
      <ul className="mb-2 flex flex-wrap gap-1.5" aria-label={label}>
        <AnimatePresence initial={false}>
          {values.map((v) => (
            <motion.li key={v} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
              <span
                className={cn(
                  'inline-flex max-w-full items-center gap-1 rounded-full border py-1 pr-1 pl-3 text-[12.5px] font-semibold',
                  tone === 'never'
                    ? 'border-[color-mix(in_srgb,var(--bad)_40%,transparent)] bg-[color-mix(in_srgb,var(--bad)_8%,transparent)] text-ink'
                    : 'border-line-2 bg-surface-2 text-ink',
                )}
              >
                <span className="truncate">{tone === 'never' ? `Never: ${v}` : v}</span>
                <button type="button" onClick={() => remove(v)} aria-label={`Remove ${v}`} className="rounded-full p-0.5 text-muted hover:bg-surface-3 hover:text-ink">
                  <X size={13} />
                </button>
              </span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <div className="flex gap-2">
        <input
          id={id}
          className={cn(inputClass, missing && 'border-[color-mix(in_srgb,var(--bad)_50%,transparent)]')}
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(text);
            }
          }}
        />
        <Button size="md" icon={<Plus size={15} />} onClick={() => add(text)} disabled={!text.trim()}>
          Add
        </Button>
      </div>
      {unused.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {unused.slice(0, 6).map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="rounded-full border border-dashed border-line-2 px-2.5 py-1 text-[12px] text-ink-2 hover:border-accent hover:text-ink">
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
