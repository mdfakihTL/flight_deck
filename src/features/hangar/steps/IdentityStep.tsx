import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { LANE_COLORS } from '../../../data/agents';
import { DEPARTMENTS } from '../../../data/org';
import { Field, inputClass } from '../../../ui/Controls';
import { cn } from '../../../ui/cn';
import { Icon, iconNames } from '../../../ui/Icon';
import { slugify, uniqueId, withName } from '../draft';
import { TEAM_OWNERS, type StepProps } from './types';

const EXTRA_COLOURS = ['#0891B2', '#DB2777', '#008A17'];
const SWATCHES: { hex: string; label: string }[] = [
  { hex: LANE_COLORS.business, label: 'Business blue' },
  { hex: LANE_COLORS.build, label: 'Build orange' },
  { hex: LANE_COLORS.test, label: 'Test aqua' },
  { hex: LANE_COLORS.uat, label: 'UAT yellow' },
  { hex: LANE_COLORS.platform, label: 'Platform violet' },
  ...EXTRA_COLOURS.map((hex, i) => ({ hex, label: ['Tower cyan', 'Memory pink', 'Field green'][i] })),
];

const MISSION_SOFT_LIMIT = 160;

export function IdentityStep({ draft, update, floor }: StepProps) {
  const [editId, setEditId] = useState(false);
  const takenOthers = floor.agentIds;
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" hint="Short and plain, like “UX Reviewer”.">
          <input className={inputClass} value={draft.name} maxLength={40} placeholder="eg Release Notes Writer" onChange={(e) => update((d) => withName(d, e.target.value, takenOthers))} />
        </Field>
        <Field label="Agent id" hint="Used in readbacks and the black box. Lowercase and dashes.">
          {editId ? (
            <input
              className={cn(inputClass, 'font-mono')}
              value={draft.id}
              maxLength={40}
              onChange={(e) => update((d) => ({ ...d, id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''), idEdited: true }))}
              onBlur={() => update((d) => ({ ...d, id: uniqueId(slugify(d.id), takenOthers) }))}
            />
          ) : (
            <div className="flex h-9.5 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3">
              <span className="flex-1 truncate font-mono text-[13px] text-ink">{draft.id}</span>
              <button type="button" onClick={() => setEditId(true)} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-semibold text-accent hover:bg-accent-soft">
                <Pencil size={12} /> Edit
              </button>
            </div>
          )}
        </Field>
      </div>

      <Field label="Mission (one sentence)" hint={`What it does, for whom. ${draft.mission.length}/${MISSION_SOFT_LIMIT} characters.`} error={draft.mission.length > MISSION_SOFT_LIMIT ? 'Keep it to one short sentence.' : undefined}>
        <textarea className={cn(inputClass, 'min-h-19 resize-y')} value={draft.mission} maxLength={240} placeholder="eg Writes release notes in plain words for every production release." onChange={(e) => update((d) => ({ ...d, mission: e.target.value }))} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Owner" hint="The person who answers for this agent.">
          <input className={inputClass} value={draft.owner} list="hangar-owners" placeholder="eg Nikhil (bot whisperer)" onChange={(e) => update((d) => ({ ...d, owner: e.target.value }))} />
          <datalist id="hangar-owners">
            {TEAM_OWNERS.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </Field>
        <Field label="Department" hint="Its AI spend is charged to this department’s budget.">
          <select className={inputClass} value={draft.dept} onChange={(e) => update((d) => ({ ...d, dept: e.target.value as typeof d.dept }))}>
            {DEPARTMENTS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div>
        <div className="mb-1.5 text-[13px] font-semibold text-ink-2">Colour</div>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
          {SWATCHES.map((s) => (
            <button
              key={s.hex}
              type="button"
              role="radio"
              aria-checked={draft.color === s.hex}
              aria-label={s.label}
              title={s.label}
              onClick={() => update((d) => ({ ...d, color: s.hex }))}
              className={cn('h-9 w-9 rounded-xl border-2 transition-transform hover:scale-105', draft.color === s.hex ? 'border-ink scale-105' : 'border-transparent')}
              style={{ background: s.hex }}
            />
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1.5 text-[13px] font-semibold text-ink-2">Icon</div>
        <div className="grid max-h-44 grid-cols-8 gap-1.5 overflow-y-auto rounded-2xl border border-line bg-surface-2 p-2 sm:grid-cols-12" role="radiogroup" aria-label="Icon">
          {iconNames().map((name) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={draft.icon === name}
              aria-label={name.replace(/-/g, ' ')}
              title={name.replace(/-/g, ' ')}
              onClick={() => update((d) => ({ ...d, icon: name }))}
              className={cn('flex aspect-square items-center justify-center rounded-lg transition-colors', draft.icon === name ? 'bg-accent text-accent-ink' : 'text-ink-2 hover:bg-surface-3')}
            >
              <Icon name={name} size={17} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
