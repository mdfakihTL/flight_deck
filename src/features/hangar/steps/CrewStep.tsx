import { Ban, Check, Info, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { WallNotice } from '../../../components/RoleHints';
import { LANE_ORDER, LANES } from '../../../domain/roles';
import type { Lane, Subagent, SubagentKind } from '../../../domain/types';
import { useEra } from '../../../store/hooks';
import { SubagentGlyph } from '../../../ui/Avatar';
import { Badge } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { Field, Segmented, Toggle, inputClass } from '../../../ui/Controls';
import { cn } from '../../../ui/cn';
import { addBring, removeBring, subCheck, toggleUse, type NewSubInput } from '../crewRules';
import type { StepProps } from './types';

const KIND_WORDS: Record<SubagentKind, string> = { ai: 'AI', rules: 'Plain rules', tool: 'Tool' };
const SCOPE_WORDS: Record<Subagent['scope'], string> = { shared: 'Shared', restricted: 'Restricted', exclusive: 'Exclusive' };

function SubRow({ sub, checked, onToggle, draft, era }: { sub: Subagent; checked: boolean; onToggle: () => void; draft: StepProps['draft']; era: ReturnType<typeof useEra> }) {
  const check = subCheck(sub, draft, era);
  const owner = sub.scope === 'exclusive' && sub.ownerAgentId ? sub.ownerAgentId : null;
  return (
    <li className={cn('rounded-2xl border p-3 transition-colors', checked ? 'border-accent bg-accent-soft' : 'border-line bg-surface', !check.ok && 'bg-surface-2')}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={`Give it ${sub.name}`}
          disabled={!check.ok}
          onClick={onToggle}
          className={cn(
            'mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors',
            checked ? 'border-accent bg-accent text-accent-ink' : 'border-line-2',
            !check.ok && 'cursor-not-allowed opacity-50',
          )}
        >
          {checked && <Check size={13} strokeWidth={3} />}
          {!check.ok && !checked && <Ban size={11} />}
        </button>
        <SubagentGlyph sub={sub} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[14px] font-bold text-ink">{sub.name}</span>
            <Badge>{KIND_WORDS[sub.kind]}</Badge>
            <Badge>{SCOPE_WORDS[sub.scope]}</Badge>
            {sub.wallSafe && sub.lane !== 'any' && <Badge tone="good">Wall-safe</Badge>}
            {owner && <Badge tone="neutral">Owner: {owner}</Badge>}
          </div>
          <p className="mt-0.5 line-clamp-2 text-[12.5px] text-muted">{sub.purpose}</p>
          {check.ok && check.reason !== 'Allowed.' && <p className="mt-1 text-[12px] font-semibold text-good-ink">{check.reason}</p>}
        </div>
      </div>
      {!check.ok && (check.wall ? <WallNotice compact reason={check.reason} className="mt-2" /> : <p className="mt-2 text-[12.5px] text-muted">{check.reason}</p>)}
    </li>
  );
}

function groupOf(sub: Subagent): Lane | 'any' {
  return sub.lane;
}

const EMPTY: NewSubInput = { name: '', purpose: '', kind: 'ai', tools: '', wallSafe: false };

export function CrewStep({ draft, update, floor }: StepProps) {
  const era = useEra();
  const [form, setForm] = useState<NewSubInput>(EMPTY);
  const groups = useMemo(() => {
    const order: (Lane | 'any')[] = ['any', ...LANE_ORDER];
    return order
      .map((g) => ({ id: g, subs: floor.subagents.filter((s) => groupOf(s) === g) }))
      .filter((g) => g.subs.length > 0);
  }, [floor.subagents]);
  const canAdd = form.name.trim().length >= 2 && form.purpose.trim().length >= 5;
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface-2 px-3.5 py-3 text-[13px] text-ink-2">
        <Info size={16} className="mt-0.5 shrink-0 text-accent" />
        Subagents hold no memory of their own: they work from the calling agent’s context pack. Shared ones serve everyone; lane-private ones never cross a wall.
      </div>
      {groups.map((g) => (
        <section key={g.id}>
          <h3 className="mb-2 text-[12px] font-bold uppercase tracking-widest text-faint">{g.id === 'any' ? 'Shared by everyone' : `${LANES[g.id].label} lane`}</h3>
          <ul className="grid gap-2 xl:grid-cols-2">
            {g.subs.map((s) => (
              <SubRow key={s.id} sub={s} draft={draft} era={era} checked={draft.uses.includes(s.id)} onToggle={() => update((d) => toggleUse(d, s.id))} />
            ))}
          </ul>
        </section>
      ))}

      <section className="rounded-2xl border border-dashed border-line-2 p-4">
        <h3 className="font-display text-[16px] font-bold text-ink">Its own subagents</h3>
        <p className="mb-3 text-[12.5px] text-muted">Exclusive to this agent. Mark one wall-safe only if it is stateless and reads finished work alone.</p>
        {draft.brings.length > 0 && (
          <ul className="mb-3 space-y-2">
            {draft.brings.map((b) => (
              <li key={b.id} className="flex items-start gap-3 rounded-xl border border-line bg-surface px-3 py-2">
                <SubagentGlyph sub={{ icon: b.icon, lane: draft.lane, name: b.name, kind: b.kind }} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-bold text-ink">
                    {b.name} <span className="font-mono text-[11.5px] font-normal text-muted">{b.id}</span>
                    <Badge>{KIND_WORDS[b.kind]}</Badge>
                    {b.wallSafe && <Badge tone="good">Wall-safe</Badge>}
                  </div>
                  <p className="text-[12.5px] text-muted">{b.purpose}</p>
                </div>
                <button type="button" onClick={() => update((d) => removeBring(d, b.id))} aria-label={`Remove ${b.name}`} className="rounded-lg p-1.5 text-muted hover:bg-surface-3 hover:text-bad-ink">
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name">
            <input className={inputClass} value={form.name} placeholder="eg Screen Differ" onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Tools it uses (comma separated)">
            <input className={inputClass} value={form.tools} placeholder="eg Playwright, preview links" onChange={(e) => setForm({ ...form, tools: e.target.value })} />
          </Field>
        </div>
        <Field label="What it does">
          <input className={cn(inputClass, 'mt-0')} value={form.purpose} placeholder="eg Lines up screenshots with the approved mockup" onChange={(e) => setForm({ ...form, purpose: e.target.value })} />
        </Field>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Segmented<SubagentKind> size="sm" label="Kind" value={form.kind} onChange={(kind) => setForm({ ...form, kind })} options={(['ai', 'rules', 'tool'] as const).map((k) => ({ value: k, label: KIND_WORDS[k] }))} />
          <Toggle size="sm" checked={form.wallSafe} onChange={(wallSafe) => setForm({ ...form, wallSafe })} label="Wall-safe" showLabel />
          <Button
            className="ml-auto"
            variant="primary"
            size="sm"
            icon={<Plus size={14} />}
            disabled={!canAdd}
            onClick={() => {
              update((d) => addBring(d, form, floor.subIds));
              setForm(EMPTY);
            }}
          >
            Add subagent
          </Button>
        </div>
      </section>
    </div>
  );
}
