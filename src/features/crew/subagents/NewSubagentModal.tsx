import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { z } from 'zod';
import { eraPhase } from '../../../domain/era';
import { LANES, LANE_ORDER } from '../../../domain/roles';
import type { Lane, Subagent, SubagentKind, SubagentScope } from '../../../domain/types';
import { useActions } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { Icon } from '../../../ui/Icon';
import { Button } from '../../../ui/Button';
import { Field, inputClass, Segmented, Toggle } from '../../../ui/Controls';
import { Modal } from '../../../ui/Modal';
import { cn } from '../../../ui/cn';
import { slugify } from '../crewHelpers';

const ICONS = ['puzzle', 'sparkles', 'shield-check', 'gauge', 'languages', 'list-checks', 'scan-search', 'bug', 'send', 'waypoints', 'book-open-check', 'git-compare'];

const formSchema = z.object({
  name: z.string().trim().min(3, 'Give it a name of at least 3 letters.').max(40, 'Keep the name under 40 letters.'),
  purpose: z.string().trim().min(15, 'Say in one sentence what it does (at least 15 letters).').max(240, 'Keep it to one or two sentences.'),
});

interface Draft {
  name: string;
  purpose: string;
  kind: SubagentKind;
  scope: SubagentScope;
  lane: Lane | 'any';
  wallSafe: boolean;
  tools: string;
  icon: string;
}

const EMPTY: Draft = { name: '', purpose: '', kind: 'ai', scope: 'restricted', lane: 'build', wallSafe: false, tools: '', icon: 'puzzle' };

/** Build a new subagent (pipeline owner only). It starts as a draft with no users. */
export function NewSubagentModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addSubagent } = useActions();
  const existing = useStore((s) => s.sim.subagents);
  const era = useStore((s) => s.sim.era);
  const [d, setD] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const id = useMemo(() => slugify(d.name), [d.name]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((cur) => ({ ...cur, [k]: v }));

  const submit = () => {
    const parsed = formSchema.safeParse({ name: d.name, purpose: d.purpose });
    const errs: Record<string, string> = {};
    if (!parsed.success) for (const i of parsed.error.issues) errs[String(i.path[0])] = i.message;
    if (!errs.name && (!id || existing.some((s) => s.id === id))) errs.name = 'A subagent with this name already exists.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const scope = d.lane === 'any' ? 'shared' : d.scope;
    const sub: Subagent = {
      id,
      name: d.name.trim(),
      purpose: d.purpose.trim(),
      icon: d.icon,
      kind: d.kind,
      scope,
      lane: d.lane,
      wallSafe: d.lane === 'any' ? true : d.wallSafe,
      usedBy: [],
      tools: d.tools.split(',').map((t) => t.trim()).filter(Boolean),
      callsMonth: 0,
      costPerCall: 0,
      phase: Math.min(3, eraPhase(era)) as 1 | 2 | 3,
      version: 'v1.0',
      status: 'draft',
    };
    if (addSubagent(sub)) {
      setD(EMPTY);
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={<Plus size={20} className="text-accent" />}
      title="New subagent"
      subtitle="A small specialist the main agents can call. It holds no memory of its own."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            Create as draft
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" error={errors.name} hint={id ? `id: ${id}` : undefined}>
          <input className={inputClass} value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="eg Release Checklist" />
        </Field>
        <Field label="Kind" hint="AI uses a model; plain rules never do.">
          <Segmented<SubagentKind>
            label="Kind"
            value={d.kind}
            onChange={(v) => set('kind', v)}
            options={[
              { value: 'ai', label: 'AI' },
              { value: 'rules', label: 'Plain rules' },
              { value: 'tool', label: 'Tool' },
            ]}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="What it does" error={errors.purpose}>
            <textarea className={cn(inputClass, 'min-h-19')} value={d.purpose} onChange={(e) => set('purpose', e.target.value)} placeholder="One or two plain sentences." />
          </Field>
        </div>
        <Field label="Lane" hint="Shared helpers serve every lane.">
          <select className={inputClass} value={d.lane} onChange={(e) => set('lane', e.target.value as Lane | 'any')}>
            <option value="any">Shared by everyone</option>
            {LANE_ORDER.map((l) => (
              <option key={l} value={l}>
                {LANES[l].label} lane
              </option>
            ))}
          </select>
        </Field>
        <Field label="Who may call it" hint={d.lane === 'any' ? 'Shared helpers are open to all.' : undefined}>
          <Segmented<SubagentScope>
            label="Scope"
            value={d.lane === 'any' ? 'shared' : d.scope}
            onChange={(v) => set('scope', v)}
            options={[
              { value: 'restricted', label: 'A list' },
              { value: 'exclusive', label: 'One agent' },
            ]}
          />
        </Field>
        <div className="sm:col-span-2 rounded-xl border border-line bg-surface-2 p-3">
          <Toggle checked={d.lane === 'any' ? true : d.wallSafe} onChange={(v) => set('wallSafe', v)} disabled={d.lane === 'any'} label="Can cross walls (stateless, reads only finished work)" showLabel />
          <p className="mt-1 text-[12.5px] text-muted">Leave this off for anything that holds lane-private work, like hidden tests or a builder’s prompts.</p>
        </div>
        <Field label="Tools it wraps" hint="Comma separated, eg Playwright, k6">
          <input className={inputClass} value={d.tools} onChange={(e) => set('tools', e.target.value)} />
        </Field>
        <Field label="Icon">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Icon">
            {ICONS.map((ic) => (
              <button key={ic} type="button" role="radio" aria-checked={d.icon === ic} aria-label={ic} onClick={() => set('icon', ic)} className={cn('flex h-9 w-9 items-center justify-center rounded-lg border', d.icon === ic ? 'border-accent bg-accent-soft text-ink' : 'border-line text-muted hover:text-ink')}>
                <Icon name={ic} size={16} />
              </button>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  );
}
