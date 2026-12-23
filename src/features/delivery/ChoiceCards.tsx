import type { ReactNode } from 'react';
import { useId } from 'react';
import { cn } from '../../ui/cn';

type Tone = 'good' | 'warn' | 'accent';

export interface Choice<T extends string> {
  value: T;
  title: string;
  /** What happens next, so nobody has to know the process to choose. */
  detail: ReactNode;
  icon: ReactNode;
  tone: Tone;
  disabled?: boolean;
  testId?: string;
}

interface ChoiceCardsProps<T extends string> {
  /** What is being chosen, for screen readers. */
  label: string;
  choices: readonly Choice<T>[];
  value: T | null;
  disabled?: boolean;
  onPick: (value: T) => void;
}

const ON: Readonly<Record<Tone, string>> = {
  good: 'border-good bg-[color-mix(in_srgb,var(--good)_9%,var(--surface))]',
  warn: 'border-warn bg-[color-mix(in_srgb,var(--warn)_12%,var(--surface))]',
  accent: 'border-accent bg-accent-soft',
};
const RING: Readonly<Record<Tone, string>> = { good: 'border-good', warn: 'border-warn', accent: 'border-accent' };
const ICON: Readonly<Record<Tone, string>> = { good: 'text-good-ink', warn: 'text-warn-ink', accent: 'text-accent' };

/**
 * The first half of a decision: a yes and a no that look different and say what they lead to. Choosing sends nothing,
 * so a slip costs nothing. The button that sends comes after it, and names what it does.
 */
export function ChoiceCards<T extends string>({ label, choices, value, disabled = false, onPick }: ChoiceCardsProps<T>) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{label}</legend>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {choices.map((c) => {
          const on = value === c.value;
          const off = disabled || c.disabled === true;
          return (
            <label
              key={c.value}
              className={cn(
                'relative flex gap-3 rounded-xl border-2 p-3.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent',
                on ? ON[c.tone] : 'border-line bg-surface',
                off ? 'opacity-60' : 'cursor-pointer',
                !on && !off && 'hover:border-line-2',
              )}
              {...(c.testId ? { 'data-testid': c.testId } : {})}
            >
              <input type="radio" name={name} value={c.value} checked={on} disabled={off} onChange={() => onPick(c.value)} className="sr-only" />
              <span className={cn('mt-0.5 shrink-0', ICON[c.tone])} aria-hidden="true">{c.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-semibold break-words text-ink">{c.title}</span>
                <span className="mt-0.5 block text-[12.5px] break-words text-muted">{c.detail}</span>
              </span>
              {/* The dot is a thick border, so it is there without colours too, eg in high contrast. */}
              <span className={cn('mt-0.5 h-4.5 w-4.5 shrink-0 rounded-full', on ? `border-[6px] ${RING[c.tone]}` : 'border-2 border-muted')} aria-hidden="true" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
