import { CheckCircle2, Download, Rocket } from 'lucide-react';
import type { ReactNode } from 'react';
import { LevelBadge } from '../../../components/badges';
import { NeedRole, TechReveal } from '../../../components/RoleHints';
import { commandById } from '../../../data/commands';
import { scoreCatalogCommand } from '../../../domain/levels';
import { LANES } from '../../../domain/roles';
import { rupees } from '../../../domain/format';
import { useCan } from '../../../store/hooks';
import { Badge } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { CodeBlock } from '../../../ui/Layout';
import { PreflightList, ProblemList, WarningList } from '../CheckList';
import { checklist, draftToCard, modelLabel, PROVIDER_LABEL, type DraftCheck } from '../draft';
import { downloadJson } from '../files';
import type { StepProps } from './types';

interface ReviewProps extends StepProps {
  check: DraftCheck;
  onAdd: () => void;
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[150px_minmax(0,1fr)]">
      <dt className="text-[12.5px] font-semibold text-muted">{label}</dt>
      <dd className="text-[13.5px] text-ink">{children}</dd>
    </div>
  );
}

function Chips({ values, empty = 'None' }: { values: string[]; empty?: string }) {
  if (!values.length) return <span className="text-muted">{empty}</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {values.map((v) => (
        <Badge key={v}>{v}</Badge>
      ))}
    </span>
  );
}

export function ReviewStep({ draft, floor, check, onAdd }: ReviewProps) {
  const canManage = useCan('agents.manage');
  const card = draftToCard(draft);
  const crewNames = [...draft.uses.map((id) => floor.subagents.find((s) => s.id === id)?.name ?? id), ...draft.brings.map((b) => `${b.name} (its own)`)];
  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-line bg-surface-2 p-4">
          <div className="mb-2 text-[12px] font-bold uppercase tracking-widest text-faint">Pre-flight checklist</div>
          <PreflightList items={checklist(draft)} />
        </div>
        <div className="space-y-3">
          {check.ok ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[color-mix(in_srgb,var(--good)_45%,transparent)] bg-[color-mix(in_srgb,var(--good)_8%,var(--surface))] p-4 text-[13.5px] text-ink">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-good" />
              <span>
                <b>Ready for the floor.</b> It passes the same checks as a team’s agent card. It joins as a draft and runs nothing until its trial.
              </span>
            </div>
          ) : (
            <ProblemList errors={check.errors} />
          )}
          {check.ok && <WarningList warnings={check.warnings} />}
        </div>
      </div>

      <dl className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
        <Line label="Lane">{LANES[draft.lane].label} · sees {LANES[draft.lane].sees.toLowerCase()}</Line>
        <Line label="Brain">
          {modelLabel(draft)} · {PROVIDER_LABEL[draft.provider]}
        </Line>
        <Line label="Crew">
          <Chips values={crewNames} />
        </Line>
        <Line label="Context pack">
          <Chips values={card.contextPack} />
        </Line>
        <Line label="Commands">
          {draft.commands.length ? (
            <span className="flex flex-wrap gap-1.5">
              {draft.commands.map((id) => {
                const cmd = commandById(id);
                return (
                  <span key={id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 py-0.5 pr-2.5 pl-0.5 text-[12.5px]">
                    <LevelBadge level={cmd ? scoreCatalogCommand(cmd).level : 3} />
                    {cmd?.label ?? id}
                  </span>
                );
              })}
            </span>
          ) : (
            <span className="text-muted">Reads only</span>
          )}
        </Line>
        <Line label="Budget">
          {rupees(draft.dailyCeiling)} a day · up to {rupees(draft.perJobCap)} a job
        </Line>
        <Line label="Starts when">
          <Chips values={draft.starts} empty="Nothing yet (required)" />
        </Line>
        <Line label="Never">
          <Chips values={draft.never} empty="Nothing yet (required)" />
        </Line>
      </dl>

      <TechReveal label="Show the agent card (JSON)">
        <CodeBlock title={`${draft.id}.agent-card.json`} code={JSON.stringify(card, null, 2)} maxHeight={320} />
      </TechReveal>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" icon={<Download size={15} />} onClick={() => downloadJson(`${draft.id}.agent-card.json`, card)}>
          Download its card
        </Button>
        {canManage ? (
          <Button variant="primary" size="lg" className="ml-auto" icon={<Rocket size={17} />} disabled={!check.ok} onClick={onAdd}>
            Add to the floor as a draft
          </Button>
        ) : (
          <NeedRole permission="agents.manage" why="Only the pipeline owner adds agents to the floor." className="w-full" />
        )}
      </div>
    </div>
  );
}
