import { motion } from 'framer-motion';
import { Check, FilePlus2, Sparkles } from 'lucide-react';
import { LaneBadge } from '../../../components/badges';
import { Badge } from '../../../ui/Badge';
import { cn } from '../../../ui/cn';
import { laneVar } from '../../../ui/colors';
import { Icon } from '../../../ui/Icon';
import { BLANK_DRAFT, draftFromCard, uniqueId, type AgentDraft } from '../draft';
import { TEMPLATES } from '../templates';
import type { StepProps } from './types';

interface StartProps extends StepProps {
  onPicked: () => void;
}

export function StartStep({ draft, update, floor, onPicked }: StartProps) {
  const pick = (next: AgentDraft) => {
    update(() => next);
    onPicked();
  };
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        {TEMPLATES.map((t, i) => {
          const selected = draft.templateId === t.id;
          return (
            <motion.button
              key={t.id}
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              onClick={() => pick({ ...draftFromCard(t.card, floor.agentIds, floor.subIds, t.id), dept: t.dept })}
              aria-pressed={selected}
              className={cn(
                'group relative flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-[border-color,transform,box-shadow] hover:-translate-y-0.5 hover:shadow-card',
                selected ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-2',
              )}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[30%] text-white" style={{ background: laneVar(t.card.agent.lane) }}>
                <Icon name={t.card.agent.icon} size={21} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="font-display text-[15.5px] font-bold text-ink">{t.label}</span>
                  {selected && <Check size={15} className="text-accent" />}
                </span>
                <span className="mt-0.5 block text-[13px] text-muted">{t.blurb}</span>
                <span className="mt-2 flex flex-wrap gap-1.5">
                  <LaneBadge lane={t.card.agent.lane} />
                  <Badge tone="accent" icon={<Sparkles size={11} />}>
                    {t.fills}
                  </Badge>
                </span>
              </span>
            </motion.button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => pick({ ...BLANK_DRAFT, id: uniqueId('new-agent', floor.agentIds) })}
        className={cn(
          'mt-3 flex w-full items-center gap-3 rounded-2xl border-2 border-dashed p-3.5 text-left transition-colors',
          draft.templateId === null && draft.name === '' ? 'border-accent bg-accent-soft' : 'border-line-2 hover:border-accent',
        )}
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[30%] bg-surface-3 text-ink-2">
          <FilePlus2 size={20} />
        </span>
        <span>
          <span className="block font-display text-[15.5px] font-bold text-ink">Start from a blank card</span>
          <span className="block text-[13px] text-muted">For a brand-new idea. The PII Shield and Cost Meter come on board by default.</span>
        </span>
      </button>
    </div>
  );
}
