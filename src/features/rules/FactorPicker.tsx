import { FACTORS } from '../../domain/levels';
import type { FactorKey, FactorScore } from '../../domain/types';
import { cn } from '../../ui/cn';
import { levelVar } from '../../ui/colors';

/** One factor, four plain options (0–3). The highest factor across all five sets the level. */
export function FactorPicker({ factor, value, onChange }: { factor: FactorKey; value: FactorScore; onChange: (v: FactorScore) => void }) {
  const info = FACTORS[factor];
  return (
    <fieldset>
      <legend className="mb-1.5 flex items-baseline gap-2">
        <span className="text-[13.5px] font-bold text-ink">{info.label}</span>
        <span className="text-[12px] text-muted">{info.question}</span>
      </legend>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="radiogroup" aria-label={info.label}>
        {info.scores.map((label, i) => {
          const score = i as FactorScore;
          const active = value === score;
          const disabled = label === '–';
          return (
            <button
              key={label + i}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(score)}
              className={cn(
                'flex min-h-13 flex-col items-start rounded-xl border px-2.5 py-1.5 text-left transition-colors disabled:opacity-35',
                active ? 'border-transparent text-ink' : 'border-line bg-surface text-ink-2 hover:border-line-2',
              )}
              style={active ? { background: `color-mix(in srgb, ${levelVar(score)} 18%, var(--surface))`, boxShadow: `inset 0 0 0 2px ${levelVar(score)}` } : undefined}
            >
              <span className="font-mono text-[11px] font-bold text-muted">{score}</span>
              <span className="text-[12.5px] leading-tight font-semibold">{disabled ? 'Not used' : label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Five tiny bars, one per factor, for tables. */
export function FactorBars({ factors }: { factors: Record<FactorKey, FactorScore> }) {
  const keys: FactorKey[] = ['where', 'undo', 'data', 'reach', 'cost'];
  return (
    <span className="inline-flex items-end gap-0.75" role="img" aria-label={keys.map((k) => `${FACTORS[k].label} ${factors[k]}`).join(', ')}>
      {keys.map((k) => (
        <span key={k} className="flex w-2.5 flex-col justify-end rounded-sm bg-surface-3" style={{ height: 22 }} title={`${FACTORS[k].label}: ${FACTORS[k].scores[factors[k]]}`}>
          <span className="block w-full rounded-sm" style={{ height: `${(factors[k] / 3) * 100}%`, background: levelVar(factors[k]) }} />
        </span>
      ))}
    </span>
  );
}
