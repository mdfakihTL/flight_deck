import { motion } from 'framer-motion';
import { Brain, Building2, Fuel, KeyRound, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { DEPARTMENTS } from '../../data/org';
import { LEVELS } from '../../domain/levels';
import { rupees } from '../../domain/format';
import type { Agent, DeptId, Lane, ModelProvider, Subagent, SubagentKind } from '../../domain/types';
import { LaneBadge, LevelBadge } from '../../components/badges';
import { AgentAvatar, SubagentGlyph } from '../../ui/Avatar';
import { Badge } from '../../ui/Badge';
import { alpha } from '../../ui/colors';
import { cn } from '../../ui/cn';
import { MODELS, PROVIDER_LABEL, modelLabel, riskiest, type AgentDraft, type Riskiest } from './draft';

export interface CrewGlyph {
  id: string;
  name: string;
  icon: string;
  lane: Lane | 'any';
  kind: SubagentKind;
}

/** What the character card shows, from a draft or from an imported card. */
export interface PreviewModel {
  id: string;
  name: string;
  icon: string;
  color: string;
  lane: Lane;
  mission: string;
  model: string;
  provider: ModelProvider;
  owner: string;
  dept: DeptId;
  crew: CrewGlyph[];
  risk: Riskiest | null;
  dailyCeiling: number;
  perJobCap: number;
  statusLabel: string;
}

export function previewFromDraft(d: AgentDraft, subagents: Subagent[]): PreviewModel {
  const crew: CrewGlyph[] = [
    ...d.uses.map((id) => subagents.find((s) => s.id === id)).filter((s): s is Subagent => Boolean(s)),
    ...d.brings.map((b) => ({ id: b.id, name: b.name, icon: b.icon, lane: d.lane, kind: b.kind })),
  ].map((s) => ({ id: s.id, name: s.name, icon: s.icon, lane: s.lane, kind: s.kind }));
  return {
    id: d.id,
    name: d.name.trim() || 'Unnamed agent',
    icon: d.icon,
    color: d.color,
    lane: d.lane,
    mission: d.mission.trim() || 'Say in one sentence what this agent does.',
    model: modelLabel(d),
    provider: d.provider,
    owner: d.owner.trim() || 'No owner yet',
    dept: d.dept,
    crew,
    risk: riskiest(d.commands),
    dailyCeiling: d.dailyCeiling,
    perJobCap: d.perJobCap,
    statusLabel: 'Draft',
  };
}

/** Preview for an agent that came from a card (its own subagents are passed separately). */
export function previewFromAgent(a: Agent, floorSubs: Subagent[], brought: Subagent[]): PreviewModel {
  const all = [...floorSubs, ...brought];
  const crew = a.subagentIds
    .map((id) => all.find((s) => s.id === id))
    .filter((s): s is Subagent => Boolean(s))
    .map((s) => ({ id: s.id, name: s.name, icon: s.icon, lane: s.lane, kind: s.kind }));
  return {
    id: a.id,
    name: a.name,
    icon: a.icon,
    color: a.color,
    lane: a.lane,
    mission: a.mission,
    model: a.model.model,
    provider: a.model.provider,
    owner: a.ownerId,
    dept: a.dept,
    crew,
    risk: riskiest(a.commandIds),
    dailyCeiling: a.budget.dailyCeiling,
    perJobCap: a.budget.perJobCap,
    statusLabel: 'Draft',
  };
}

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-muted">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-faint">{label}</div>
        <div className="text-[13.5px] text-ink">{children}</div>
      </div>
    </div>
  );
}

export function PreviewCard({ model, children, className }: { model: PreviewModel; children?: ReactNode; className?: string }) {
  const dept = DEPARTMENTS.find((x) => x.id === model.dept);
  const known = (MODELS as readonly string[]).includes(model.model) || model.provider === 'none';
  return (
    <div className={cn('relative overflow-hidden rounded-3xl border border-line bg-surface shadow-pop', className)}>
      <div className="relative h-28 overflow-hidden fd-grid" style={{ background: `linear-gradient(135deg, ${alpha(model.color, 34)}, ${alpha(model.color, 6)})` }}>
        <div className="absolute top-3 right-3 flex gap-1.5">
          <Badge tone="neutral">{model.statusLabel}</Badge>
          <Badge tone="warn">Rookie</Badge>
        </div>
        <div className="absolute top-3 left-4 font-mono text-[11.5px] text-ink-2">{model.id}</div>
      </div>
      <div className="relative -mt-12 flex flex-col items-center px-5 text-center">
        <div className="relative">
          <motion.span
            className="absolute -inset-3 rounded-[34%] border-2 border-dashed"
            style={{ borderColor: alpha(model.color, 60) }}
            animate={{ rotate: 360 }}
            transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
            aria-hidden="true"
          />
          <motion.div key={`${model.icon}-${model.color}`} initial={{ scale: 0.85, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
            <AgentAvatar agent={{ icon: model.icon, lane: model.lane, color: model.color, source: 'built', name: model.name }} size="xl" working />
          </motion.div>
        </div>
        <div className="mt-4 font-display text-[22px] font-extrabold leading-tight text-ink">{model.name}</div>
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
          <LaneBadge lane={model.lane} />
          {dept && <Badge dot={`var(--dept-${dept.id})`}>{dept.short}</Badge>}
        </div>
        <p className="mt-3 text-[13.5px] leading-snug text-ink-2">“{model.mission}”</p>
      </div>
      <div className="mt-3 divide-y divide-line border-t border-line px-5">
        <Row icon={<Brain size={15} />} label="Brain">
          {model.model} <span className="text-muted">· {PROVIDER_LABEL[model.provider]}</span>
          {!known && <span className="text-muted"> · custom</span>}
        </Row>
        <Row icon={<Users size={15} />} label={`Crew · ${model.crew.length} subagent${model.crew.length === 1 ? '' : 's'}`}>
          {model.crew.length ? (
            <span className="mt-1 flex flex-wrap gap-1">
              {model.crew.map((c) => (
                <SubagentGlyph key={c.id} sub={c} size="sm" />
              ))}
            </span>
          ) : (
            <span className="text-muted">None yet</span>
          )}
        </Row>
        <Row icon={<KeyRound size={15} />} label="Riskiest command">
          {model.risk ? (
            <span className="flex flex-wrap items-center gap-2">
              <LevelBadge level={model.risk.level} />
              <span className="text-ink-2">{model.risk.label}</span>
              <span className="text-[12px] text-muted">({LEVELS[model.risk.level].name})</span>
            </span>
          ) : (
            <span className="text-muted">Reads only</span>
          )}
        </Row>
        <Row icon={<Fuel size={15} />} label="Budget">
          {rupees(model.dailyCeiling)} a day <span className="text-muted">· up to {rupees(model.perJobCap)} a job</span>
        </Row>
        <Row icon={<Building2 size={15} />} label="Owner">
          {model.owner}
        </Row>
      </div>
      {children && <div className="border-t border-line bg-surface-2 px-5 py-4">{children}</div>}
    </div>
  );
}
