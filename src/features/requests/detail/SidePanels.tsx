import { Lock, Moon, Package, Users, Wallet } from 'lucide-react';
import { ExpertOnly } from '../../../components/RoleHints';
import { LaneBadge } from '../../../components/badges';
import { personaById } from '../../../data/people';
import { HOURS_SAVED_PER_REQUEST, RUPEES_PER_PERSON_HOUR, isUnset, usedRatio } from '../../../domain/budget';
import { endedEarly } from '../../../domain/ended';
import { compact, pct, rupees } from '../../../domain/format';
import { canSeeArtifact, ROLES } from '../../../domain/roles';
import { fmtDuration, MINUTE } from '../../../domain/time';
import type { RequestItem } from '../../../domain/types';
import { useNames, usePersona } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { ActorAvatar, PersonAvatar } from '../../../ui/Avatar';
import { Card, CardHeader } from '../../../ui/Card';
import { cn } from '../../../ui/cn';
import { Icon } from '../../../ui/Icon';
import { ProgressBar } from '../../../ui/Meters';
import { deptName, personName } from '../shared/requestHelpers';
import { ARTIFACT_ICON } from './artifactMeta';

/** Everything the agents and people produced, newest first. Walled items show a lock, never their content. */
export function ArtifactsPanel({ request, onOpen }: { request: RequestItem; onOpen: (id: string) => void }) {
  const persona = usePersona();
  const perms = useStore((s) => s.sim.perms);
  const names = useNames();
  const list = request.artifacts.slice().reverse();
  return (
    <Card className="mb-4">
      <CardHeader icon={<Package size={17} />} eyebrow={`${list.length} artifacts`} title="What was produced" subtitle="Each one names its author, version and owning lane." />
      {list.length === 0 && <p className="text-sm text-muted">Nothing yet. Intake is the first to write.</p>}
      <ul className="grid grid-cols-1 gap-2">
        {list.map((a) => {
          const vis = canSeeArtifact(perms, persona.role, a.kind);
          return (
            <li key={a.id}>
              <button type="button" onClick={() => onOpen(a.id)} className={cn('flex w-full items-start gap-3 rounded-xl border p-2.5 text-left transition-colors hover:border-line-2', vis.visible ? 'border-line bg-surface' : 'border-dashed border-[color-mix(in_srgb,var(--wall)_45%,transparent)] bg-[color-mix(in_srgb,var(--wall)_5%,var(--surface))]')}>
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-ink-2">
                  {vis.visible ? <Icon name={ARTIFACT_ICON[a.kind]} size={15} /> : <Lock size={15} className="text-wall" aria-label="hidden by a wall" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="min-w-0 text-[13.5px] font-semibold break-words text-ink">{a.title}</span>
                    <span className="font-mono text-[11px] text-muted">{a.version}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-muted">{vis.visible ? a.preview : 'Behind a wall for your role.'}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-[11.5px] text-faint">
                    <ActorAvatar id={a.by} size="xs" />
                    {names[a.by] ?? a.by}
                  </span>
                </span>
                <LaneBadge lane={a.lane} className="hidden sm:inline-flex" />
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const DEFAULT_REQUEST_CAP = 1500;

/** Money and time: what this request cost, who pays, and the night hours agents put in. */
export function CostPanel({ request }: { request: RequestItem }) {
  const budget = useStore((s) => s.sim.budgets.find((b) => b.dept === request.dept));
  const used = budget ? usedRatio(budget) : 0;
  const cap = budget?.requestCap ?? DEFAULT_REQUEST_CAP;
  const value = HOURS_SAVED_PER_REQUEST * RUPEES_PER_PERSON_HOUR;
  return (
    <Card className="mb-4">
      <CardHeader icon={<Wallet size={17} />} eyebrow="Cost and time" title={rupees(request.cost)} subtitle={`AI spend so far, charged to ${deptName(request.dept)}’s budget. Expected about ₹400 for a whole request.`} />
      {budget && isUnset(budget) && <p className="mb-3 text-[12.5px] text-muted">{deptName(request.dept)} has no AI budget for this month yet.</p>}
      {budget && !isUnset(budget) && (
        <div className="mb-3">
          <div className="mb-1 flex justify-between text-[12.5px] text-muted">
            <span>{deptName(request.dept)} budget this month</span>
            <span className="font-semibold text-ink-2">{pct(used)} used</span>
          </div>
          <ProgressBar value={used} color={used >= 1 ? 'var(--bad)' : used >= 0.8 ? 'var(--serious)' : 'var(--good)'} label="Department budget used" />
        </div>
      )}
      <div className="flex items-start gap-2 rounded-xl bg-surface-2 p-2.5 text-[13px] text-ink-2">
        <Moon size={16} className="mt-0.5 shrink-0 text-platform" aria-hidden="true" />
        <span>
          <strong className="font-semibold text-ink">{fmtDuration(request.nightMinutes * MINUTE)}</strong> of agent work happened while people slept.
        </span>
      </div>
      {!endedEarly(request) && (
        <p className="mt-2 text-[12.5px] text-muted">
          When it lands: about {HOURS_SAVED_PER_REQUEST} people-hours back (≈ {rupees(value)} of time at ₹{RUPEES_PER_PERSON_HOUR}/h).
        </p>
      )}
      <ExpertOnly>
        <p className="mt-2 font-mono text-[12px] text-muted">
          tokens {compact(request.tokens)} · rate ₹175 per 1M · {cap > 0 ? `cap ₹${cap}/request` : 'no cap per request'}
        </p>
      </ExpertOnly>
    </Card>
  );
}

/** Flight Control's "who touched this" record: the reason nobody approves their own work. */
export function TouchedBy({ request }: { request: RequestItem }) {
  const people = Array.from(new Set([...request.touchedBy, ...(request.builderId ? [request.builderId] : [])]));
  return (
    <Card className="mb-4">
      <CardHeader icon={<Users size={17} />} eyebrow="Who touched this" title={people.length === 1 ? '1 person' : `${people.length} people`} subtitle="If the person asked to approve worked on it, the gate moves to the next person." />
      <ul className="space-y-2">
        {people.map((id) => {
          const p = personaById(id);
          return (
            <li key={id} className="flex items-center gap-2.5 text-[13px]">
              <PersonAvatar id={id} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{personName(id)}</span>
                <span className="block text-[12px] text-muted">{p ? ROLES[p.role].label : 'Colleague'}</span>
              </span>
              {id === request.builderId && <span className="rounded-full bg-[color-mix(in_srgb,var(--build)_16%,transparent)] px-2 py-0.5 text-[11px] font-bold text-ink">built it</span>}
              {id === request.requesterId && <span className="rounded-full bg-[color-mix(in_srgb,var(--business)_16%,transparent)] px-2 py-0.5 text-[11px] font-bold text-ink">asked</span>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
