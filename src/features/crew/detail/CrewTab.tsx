import { AnimatePresence, motion } from 'framer-motion';
import { Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LaneBadge } from '../../../components/badges';
import { NeedRole, WallNotice } from '../../../components/RoleHints';
import { canUseSubagent } from '../../../domain/crew';
import type { Agent, Subagent, SubagentScope } from '../../../domain/types';
import { useActions, useCan } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { SubagentGlyph } from '../../../ui/Avatar';
import { Badge } from '../../../ui/Badge';
import { Button, IconButton } from '../../../ui/Button';
import { Card } from '../../../ui/Card';
import { inputClass } from '../../../ui/Controls';
import { KIND_INFO, SCOPE_INFO } from '../crewHelpers';

const ORDER: SubagentScope[] = ['shared', 'restricted', 'exclusive'];

function SubRow({ sub, canEdit, onRemove }: { sub: Subagent; canEdit: boolean; onRemove: () => void }) {
  return (
    <li className="flex items-start gap-3 rounded-xl border border-line bg-surface px-3 py-2.5">
      <SubagentGlyph sub={sub} size="md" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[14px] font-bold text-ink">{sub.name}</span>
          <Badge>{KIND_INFO[sub.kind].label}</Badge>
          {sub.lane === 'any' ? <LaneBadge lane="any" /> : <LaneBadge lane={sub.lane} />}
        </div>
        <p className="mt-0.5 text-[13px] text-ink-2">{sub.purpose}</p>
      </div>
      {canEdit && sub.scope !== 'exclusive' && (
        <IconButton size="sm" label={`Take ${sub.name} away`} onClick={onRemove}>
          <X size={15} />
        </IconButton>
      )}
    </li>
  );
}

export function CrewTab({ agent }: { agent: Agent }) {
  const subagents = useStore((s) => s.sim.subagents);
  const { shareSubagent, unshareSubagent } = useActions();
  const canEdit = useCan('subagents.manage');
  const [pick, setPick] = useState('');
  const [refusal, setRefusal] = useState<{ text: string; wall: boolean } | null>(null);

  const mine = useMemo(() => subagents.filter((s) => agent.subagentIds.includes(s.id)), [subagents, agent.subagentIds]);
  const others = useMemo(() => subagents.filter((s) => !agent.subagentIds.includes(s.id) && s.status !== 'planned'), [subagents, agent.subagentIds]);

  const give = () => {
    const sub = subagents.find((s) => s.id === pick);
    if (!sub) return;
    const ok = shareSubagent(sub.id, agent.id);
    if (ok) {
      setRefusal(null);
      setPick('');
      return;
    }
    const check = canUseSubagent(sub, agent);
    setRefusal({ text: check.reason, wall: Boolean(check.wall) });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        {ORDER.map((scope) => {
          const list = mine.filter((s) => s.scope === scope);
          if (!list.length) return null;
          return (
            <section key={scope}>
              <h3 className="mb-2 text-[12px] font-bold uppercase tracking-widest text-faint">
                {SCOPE_INFO[scope].label} · {list.length}
              </h3>
              <ul className="space-y-2">
                {list.map((s) => (
                  <SubRow key={s.id} sub={s} canEdit={canEdit} onRemove={() => unshareSubagent(s.id, agent.id)} />
                ))}
              </ul>
            </section>
          );
        })}
        {!mine.length && <p className="text-[13.5px] text-muted">No subagents yet.</p>}
      </div>
      <Card className="self-start">
        <div className="mb-1 font-display text-[16px] font-bold text-ink">Give it a subagent</div>
        <p className="mb-3 text-[13px] text-muted">Shared helpers serve anyone. Lane-private helpers never cross a wall, whatever you pick here.</p>
        {canEdit ? (
          <>
            <label className="mb-2 block">
              <span className="sr-only">Subagent</span>
              <select className={inputClass} value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="">Choose a subagent…</option>
                {others.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({SCOPE_INFO[s.scope].label.toLowerCase()})
                  </option>
                ))}
              </select>
            </label>
            <Button variant="primary" icon={<Plus size={15} />} disabled={!pick} onClick={give} className="w-full">
              Give to {agent.name}
            </Button>
          </>
        ) : (
          <NeedRole permission="subagents.manage" why="Only the pipeline owner shares subagents." />
        )}
        <AnimatePresence>
          {refusal && (
            <motion.div initial={{ opacity: 0, x: 0 }} animate={{ opacity: 1, x: [0, -8, 8, -5, 5, 0] }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }} className="mt-3">
              {refusal.wall ? <WallNotice reason={refusal.text} /> : <p className="rounded-xl bg-surface-2 p-3 text-[13px] text-ink-2">{refusal.text}</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </div>
  );
}
