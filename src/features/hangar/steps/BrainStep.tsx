import { AlertTriangle, Check, Cloud, Cog, Server, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { ExpertOnly } from '../../../components/RoleHints';
import { checkerModelWarning } from '../../../domain/crew';
import type { ModelProvider, ModelTier } from '../../../domain/types';
import { Badge } from '../../../ui/Badge';
import { Segmented, Toggle } from '../../../ui/Controls';
import { cn } from '../../../ui/cn';
import { MODELS } from '../draft';
import type { StepProps } from './types';

const PROVIDERS: { id: ModelProvider; title: string; plain: string; icon: ReactNode; badge?: ReactNode }[] = [
  { id: 'bedrock-india', title: 'Bedrock · India', plain: 'Runs inside TLE’s own AWS account through the India profile (Mumbai and Hyderabad). The default.', icon: <Server size={18} /> },
  {
    id: 'ai-api',
    title: 'AI API via ask_ai()',
    plain: 'The third-party API in the knowledge-graph design. Until Security signs off, only redacted, code-free text goes here.',
    icon: <Cloud size={18} />,
    badge: (
      <Badge tone="warn" icon={<ShieldAlert size={12} />}>
        Needs security sign-off
      </Badge>
    ),
  },
  { id: 'none', title: 'No model: plain rules', plain: 'Fully predictable and almost free, like the PII Shield. Best when the job needs no judgement.', icon: <Cog size={18} /> },
];

const TIER_FOR: Record<string, ModelTier> = { 'Claude Haiku 5.5': 'fast', 'Claude Sonnet 5.5': 'balanced', 'Claude Opus 5.5': 'deep' };

const TIER_WORDS: Record<ModelTier, string> = {
  fast: 'Fast and cheapest. Sorting, short summaries, messages.',
  balanced: 'The everyday choice. Specs, research, code.',
  deep: 'Most careful, several times the cost. Architecture, checking others’ work.',
};

export function BrainStep({ draft, update, floor }: StepProps) {
  const checkModel = draft.strictChecker ? `${draft.model} · strict settings` : draft.model;
  const warning = draft.provider === 'none' ? null : checkerModelWarning(draft.lane, checkModel, floor.builderModels);
  return (
    <div className="space-y-5">
      <div className="grid gap-2.5 md:grid-cols-3" role="radiogroup" aria-label="Provider">
        {PROVIDERS.map((p) => {
          const active = draft.provider === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => update((d) => ({ ...d, provider: p.id }))}
              className={cn('flex flex-col gap-2 rounded-2xl border p-3.5 text-left transition-colors', active ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-2')}
            >
              <span className="flex items-center gap-2 text-ink">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-3 text-ink-2">{p.icon}</span>
                <span className="font-display text-[15px] font-bold">{p.title}</span>
                {active && <Check size={15} className="ml-auto text-accent" />}
              </span>
              <span className="text-[12.5px] text-muted">{p.plain}</span>
              {p.badge}
            </button>
          );
        })}
      </div>

      <div className={cn('space-y-4 rounded-2xl border border-line bg-surface-2 p-4', draft.provider === 'none' && 'opacity-50')}>
        <div>
          <div className="mb-1.5 text-[13px] font-semibold text-ink-2">Model</div>
          <Segmented<string>
            label="Model"
            value={draft.model}
            onChange={(model) => update((d) => ({ ...d, model, tier: TIER_FOR[model] ?? d.tier }))}
            options={MODELS.map((m) => ({ value: m, label: m.replace('Claude ', '').replace(' 5.5', '') }))}
          />
          <p className="mt-2 text-[12.5px] text-muted">{TIER_WORDS[draft.tier]}</p>
        </div>
        {draft.lane === 'test' && (
          <Toggle
            checked={draft.strictChecker}
            onChange={(on) => update((d) => ({ ...d, strictChecker: on }))}
            label="Strict checker settings (different prompt and temperature from the builders)"
            showLabel
          />
        )}
        <ExpertOnly>
          <div className="font-mono text-[12px] text-muted">
            ask_ai(provider=&quot;{draft.provider}&quot;, model=&quot;{draft.model}&quot;, tier=&quot;{draft.tier}&quot;) · India inference profile only · invocation logging off
          </div>
        </ExpertOnly>
      </div>

      {warning ? (
        <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-[color-mix(in_srgb,var(--warn)_50%,transparent)] bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] px-3.5 py-3 text-[13px] text-ink">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn-ink" />
          <span>
            <b>Same brain as a builder.</b> {warning}
          </span>
        </div>
      ) : (
        draft.lane === 'test' && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[color-mix(in_srgb,var(--good)_40%,transparent)] bg-[color-mix(in_srgb,var(--good)_8%,transparent)] px-3.5 py-3 text-[13px] text-ink">
            <Check size={16} className="mt-0.5 shrink-0 text-good-ink" />A checker with a different brain from the builders, so they don’t share blind spots.
          </div>
        )
      )}
    </div>
  );
}
