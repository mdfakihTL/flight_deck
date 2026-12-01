import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import { BrickWall, Plus, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LaneBadge } from '../../../components/badges';
import { ExpertOnly, WallNotice } from '../../../components/RoleHints';
import { canUseSubagent } from '../../../domain/crew';
import { rupees } from '../../../domain/format';
import type { Agent, Subagent } from '../../../domain/types';
import { AgentAvatar, SubagentGlyph } from '../../../ui/Avatar';
import { Badge } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { inputClass } from '../../../ui/Controls';
import { Tip } from '../../../ui/Layout';
import { cn } from '../../../ui/cn';
import { KIND_INFO } from '../crewHelpers';

export interface SubagentRowProps {
  sub: Subagent;
  agents: Agent[];
  canEdit: boolean;
  /** Increments when the row should shake (a wall stopped a share). */
  shake: number;
  refusal?: { text: string; wall: boolean };
  onGive: (subId: string, agentId: string) => void;
}

export function SubagentRow({ sub, agents, canEdit, shake, refusal, onGive }: SubagentRowProps) {
  const controls = useAnimationControls();
  const [pick, setPick] = useState('');
  useEffect(() => {
    if (shake > 0) void controls.start({ x: [0, -12, 12, -8, 8, -4, 0], transition: { duration: 0.5 } });
  }, [shake, controls]);
  const users = agents.filter((a) => sub.usedBy.includes(a.id) && a.status !== 'planned');
  const candidates = agents.filter((a) => !sub.usedBy.includes(a.id) && a.status !== 'planned' && a.status !== 'retired');
  return (
    <motion.li animate={controls} id={`sub-${sub.id}`} tabIndex={-1} className={cn('rounded-2xl border bg-surface p-4 shadow-card outline-none', refusal?.wall ? 'border-[color-mix(in_srgb,var(--wall)_55%,transparent)]' : 'border-line')}>
      <div className="flex flex-wrap items-start gap-3">
        <SubagentGlyph sub={sub} size="lg" />
        <div className="min-w-55 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-display text-[16px] font-bold text-ink">{sub.name}</span>
            <Badge>{KIND_INFO[sub.kind].label}</Badge>
            <LaneBadge lane={sub.lane} />
            {sub.wallSafe ? (
              <Tip text="Stateless and reads only finished work, so it may cross a wall.">
                <Badge tone="good" icon={<ShieldCheck size={12} />}>
                  Can cross walls
                </Badge>
              </Tip>
            ) : (
              <Tip text="Holds lane-private work: it never serves an agent in another lane.">
                <Badge tone="wall" icon={<BrickWall size={12} />}>
                  Stays in its lane
                </Badge>
              </Tip>
            )}
            {sub.status !== 'live' && <Badge tone="warn">{sub.status === 'planned' ? `Phase ${sub.phase}` : sub.status}</Badge>}
          </div>
          <p className="mt-1 text-[13.5px] text-ink-2">{sub.purpose}</p>
          <ExpertOnly>
            <p className="mt-1 font-mono text-[11.5px] text-muted">
              id {sub.id} · {sub.version}
              {sub.model ? ` · ${sub.model.model}` : ''}
              {sub.tools.length ? ` · tools: ${sub.tools.join(', ')}` : ''}
            </p>
          </ExpertOnly>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-right">
          <div className="flex -space-x-1.5" aria-label={`Used by ${users.map((u) => u.name).join(', ') || 'nobody yet'}`}>
            {users.slice(0, 8).map((u) => (
              <AgentAvatar key={u.id} agent={u} size="sm" className="rounded-[30%] ring-2 ring-surface" />
            ))}
            {users.length > 8 && <span className="flex h-7 items-center pl-3 text-[12px] font-semibold text-muted">+{users.length - 8}</span>}
          </div>
          <div className="text-[12px] text-muted">
            {sub.callsMonth.toLocaleString('en-IN')} calls this month · {sub.costPerCall > 0 ? `${rupees(sub.costPerCall)} a call` : 'no model cost'}
          </div>
        </div>
      </div>
      {canEdit && candidates.length > 0 && sub.status !== 'planned' && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <label className="min-w-50 flex-1">
            <span className="sr-only">Give {sub.name} to an agent</span>
            <select className={inputClass} value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Give to an agent…</option>
              {candidates.map((a) => {
                const check = canUseSubagent(sub, a);
                return (
                  <option key={a.id} value={a.id}>
                    {a.name}
                    {check.ok ? '' : check.wall ? ' (wall)' : ' (not allowed)'}
                  </option>
                );
              })}
            </select>
          </label>
          <Button size="sm" icon={<Plus size={14} />} disabled={!pick} onClick={() => { onGive(sub.id, pick); setPick(''); }}>
            Give
          </Button>
        </div>
      )}
      <AnimatePresence>
        {refusal && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-3 overflow-hidden">
            {refusal.wall ? <WallNotice reason={refusal.text} /> : <p className="rounded-xl bg-surface-2 p-3 text-[13px] text-ink-2">{refusal.text}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}
