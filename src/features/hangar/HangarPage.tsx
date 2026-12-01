import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, FileUp, Info, Warehouse } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { eraPhase } from '../../domain/era';
import type { Agent } from '../../domain/types';
import { useActions, useCan, useEra } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Button, LinkButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { PageHeader } from '../../ui/Layout';
import { ProgressRing } from '../../ui/Meters';
import { PreflightList } from './CheckList';
import { agentFromCheck, BLANK_DRAFT, checklist, validateDraft, type AgentDraft } from './draft';
import { PreviewCard, previewFromDraft } from './PreviewCard';
import { StepBody } from './StepBody';
import { STEP_DEFS, Stepper, type StepId } from './Stepper';
import { SuccessPanel } from './SuccessPanel';
import { useFloorIds } from './useFloor';

function stepComplete(id: StepId, d: AgentDraft, ok: boolean): boolean {
  if (id === 'identity') return d.name.trim().length >= 2 && d.mission.trim().length >= 10 && d.owner.trim().length >= 2;
  if (id === 'budget') return d.starts.length > 0 && d.never.length > 0;
  if (id === 'review') return ok;
  return true;
}

export function HangarPage() {
  const floor = useFloorIds();
  const actions = useActions();
  const era = useEra();
  const canManage = useCan('agents.manage');
  const [draft, setDraft] = useState<AgentDraft>(BLANK_DRAFT);
  const [step, setStep] = useState<StepId>('start');
  const [visited, setVisited] = useState<Set<StepId>>(() => new Set<StepId>(['start']));
  const [added, setAdded] = useState<Agent | null>(null);

  const update = useCallback((fn: (d: AgentDraft) => AgentDraft) => setDraft((d) => fn(d)), []);
  const check = useMemo(() => validateDraft(draft, floor.ctx), [draft, floor.ctx]);
  const preview = useMemo(() => previewFromDraft(draft, floor.subagents), [draft, floor.subagents]);
  const items = checklist(draft);
  const required = items.filter((i) => i.required);
  const requiredDone = required.filter((i) => i.done).length;

  const index = STEP_DEFS.findIndex((s) => s.id === step);
  const def = STEP_DEFS[index];
  const go = (id: StepId) => {
    setStep(id);
    setVisited((v) => new Set([...v, id]));
  };
  const done = new Set<StepId>(STEP_DEFS.filter((s) => visited.has(s.id) && s.id !== step && stepComplete(s.id, draft, check.ok)).map((s) => s.id));

  const add = () => {
    if (!check.ok) return;
    const phase = Math.min(3, eraPhase(era)) as 1 | 2 | 3;
    const agent: Agent = { ...agentFromCheck(check, draft, useStore.getState().sim.now), phase };
    const subs = check.newSubagents.map((s) => ({ ...s, phase }));
    if (actions.addAgent(agent, subs)) setAdded(agent);
  };
  const reset = () => {
    setAdded(null);
    setDraft(BLANK_DRAFT);
    setStep('start');
    setVisited(new Set<StepId>(['start']));
  };

  return (
    <>
      <PageHeader
        eyebrow="Hangar"
        icon={<Warehouse size={14} />}
        title="Build a new crew member"
        lede="Every agent is built the same way: one job, one lane, a brain, a few subagents, a fence of permissions and a budget. New agents start as drafts and earn their way to live."
        actions={
          <>
            <LinkButton to="/hangar/import" variant="secondary" icon={<FileUp size={15} />}>
              Import an agent card
            </LinkButton>
            <LinkButton to="/crew" variant="ghost">
              See the crew
            </LinkButton>
          </>
        }
      />
      {added ? (
        <SuccessPanel agent={added} onAnother={reset} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-3">
            {!canManage && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface-2 px-4 py-3 text-[13px] text-ink-2">
                <Info size={16} className="mt-0.5 shrink-0 text-accent" />
                You can design an agent and download its card. Only the pipeline owner adds it to the floor.
              </div>
            )}
            <Card padded={false}>
              <div className="border-b border-line px-3 py-2.5">
                <Stepper current={step} done={done} onGo={go} />
              </div>
              <div className="px-4 py-5 sm:px-6">
                <div className="mb-4">
                  <div className="text-[12px] font-bold uppercase tracking-widest text-accent">
                    Step {index + 1} of {STEP_DEFS.length}
                  </div>
                  <h2 className="font-display text-[22px] font-extrabold leading-tight text-ink">{def.title}</h2>
                  <p className="mt-0.5 text-[13.5px] text-muted">{def.hint}</p>
                </div>
                <AnimatePresence mode="wait">
                  <motion.div key={step} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: 0.18 }}>
                    <StepBody step={step} draft={draft} update={update} floor={floor} check={check} onPicked={() => go('identity')} onAdd={add} />
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-line bg-surface-2 px-4 py-3 sm:px-6">
                <Button variant="ghost" icon={<ArrowLeft size={15} />} disabled={index === 0} onClick={() => go(STEP_DEFS[index - 1].id)}>
                  Back
                </Button>
                {index < STEP_DEFS.length - 1 && (
                  <Button variant="primary" iconRight={<ArrowRight size={15} />} onClick={() => go(STEP_DEFS[index + 1].id)}>
                    Next: {STEP_DEFS[index + 1].label}
                  </Button>
                )}
              </div>
            </Card>
          </div>
          <aside className="self-start xl:sticky xl:top-24">
            <PreviewCard model={preview}>
              <div className="flex items-center gap-3">
                <ProgressRing value={requiredDone / required.length} size={48} stroke={5} color={requiredDone === required.length ? 'var(--good)' : 'var(--accent)'}>
                  <span className="text-[12px] font-bold text-ink">
                    {requiredDone}/{required.length}
                  </span>
                </ProgressRing>
                <div>
                  <div className="text-[13.5px] font-bold text-ink">{requiredDone === required.length ? 'Ready for review' : 'Parts still to fit'}</div>
                  <div className="text-[12px] text-muted">Required parts fitted</div>
                </div>
              </div>
              <div className="mt-3">
                <PreflightList items={items} />
              </div>
            </PreviewCard>
          </aside>
        </div>
      )}
    </>
  );
}
