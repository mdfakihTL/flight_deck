import { AnimatePresence, motion } from 'framer-motion';
import { Bug, CircleHelp, Eye, ShieldCheck, Shuffle } from 'lucide-react';
import { useMemo } from 'react';
import { TechReveal } from '../../../components/RoleHints';
import { DEMO_DATA } from '../../../config/demoData';
import { classify, piiLabel, redactPII, splitNeeds, tagNeed } from '../../../domain/engine/capture';
import { Badge } from '../../../ui/Badge';
import { Card, CardHeader } from '../../../ui/Card';
import { TAG_INFO } from '../shared/CandidatePicker';

const KIND = {
  change: { icon: Shuffle, word: 'a change', next: 'Intake will split it into needs and check each against what exists. You pick what to take up.' },
  bug: { icon: Bug, word: 'a bug', next: 'Bugs skip TDRF: straight to JIRA, reproduced first, then a developer picks how to fix it.' },
  question: { icon: CircleHelp, word: 'a question', next: 'Questions are answered from the knowledge base straight away.' },
} as const;

/** Updates as you type: what the PII Shield removes, and what Intake will probably find. */
export function LivePreview({ text }: { text: string }) {
  const view = useMemo(() => {
    const { text: clean, hits } = redactPII(text);
    const kind = classify(clean);
    const needs = kind === 'change' ? splitNeeds(clean).map((n) => ({ text: n, ...tagNeed(n) })) : [];
    return { clean, hits, kind, needs };
  }, [text]);
  const k = KIND[view.kind];
  const empty = text.trim().length === 0;
  return (
    <Card className="lg:sticky lg:top-24">
      <CardHeader icon={<Eye size={17} />} eyebrow="Live preview" title="What Intake will see" subtitle="Personal data is removed by plain code before anything is stored or sent to a model." />
      {empty ? (
        <p className="text-sm text-muted">Start typing, or pick an example. The preview updates as you write.</p>
      ) : (
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center gap-2 text-[12.5px] font-bold text-ink-2">
              <ShieldCheck size={15} className="text-good" aria-hidden="true" />
              PII Shield
            </div>
            <AnimatePresence initial={false}>
              {view.hits.length === 0 ? (
                <motion.p key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[13px] text-muted">
                  Nothing personal found.
                </motion.p>
              ) : (
                <motion.div key="hits" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap gap-1.5">
                  {view.hits.map((h, i) => (
                    <Badge key={`${h.kind}-${i}`} tone="good" icon={<ShieldCheck size={11} />}>
                      will remove: {piiLabel(h.kind)}
                    </Badge>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
            <p className="mt-2 rounded-xl border border-line bg-surface-2 p-3 text-[13.5px] leading-relaxed whitespace-pre-wrap text-ink-2">{view.clean}</p>
            <TechReveal className="mt-2" label="How the shield works">
              <div className="rounded-xl border border-line bg-surface-2 p-3 text-[12.5px] text-ink-2">
                <div className="mb-1 font-semibold text-ink">Control E1 · plain code, not a model</div>
                <p className="mb-2 text-muted">Pattern rules for Aadhaar, PAN, Indian phone numbers, outside email addresses and roll numbers. Every hit is logged in the black box as evidence.</p>
                {view.hits.length > 0 && (
                  <ul className="space-y-1 font-mono text-[12px]">
                    {view.hits.map((h, i) => (
                      <li key={`${h.original}-${i}`}>
                        <span className="text-bad-ink line-through">{h.original}</span> → <span className="text-good-ink">{h.replacement}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </TechReveal>
          </div>
          <div>
            <div className="mb-1.5 flex items-center gap-2 text-[12.5px] font-bold text-ink-2">
              <k.icon size={15} className="text-accent" aria-hidden="true" />
              Looks like {k.word}
            </div>
            <p className="text-[13px] text-muted">{k.next}</p>
          </div>
          {view.needs.length > 0 && (
            <div>
              <div className="mb-1.5 text-[12.5px] font-bold text-ink-2">
                Intake will probably find {view.needs.length} need{view.needs.length > 1 ? 's' : ''}
              </div>
              <ul className="space-y-1.5">
                {view.needs.map((n, i) => {
                  const t = TAG_INFO[n.tag];
                  return (
                    <li key={`${n.text}-${i}`} className="flex items-start gap-2 text-[13px]">
                      {/* What exists already is the demo's own knowledge: on the real floor Intake looks it up. */}
                      {DEMO_DATA ? <Badge tone={t.tone}>{t.label}</Badge> : <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />}
                      <span className="min-w-0 flex-1 text-ink-2">{n.text}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
