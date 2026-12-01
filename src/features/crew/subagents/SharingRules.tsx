import { BrickWall, Brain, Globe, Lock, Users } from 'lucide-react';
import { Card } from '../../../ui/Card';

const RULES = [
  { icon: Brain, title: 'No memory of their own', text: 'Subagents work from the calling agent’s context pack and forget it when the job ends.' },
  { icon: Globe, title: 'Shared helpers serve everyone', text: 'Common services like the PII Shield and the Graph Navigator can be called by any agent.' },
  { icon: Users, title: 'Restricted helpers serve a list', text: 'Only the agents on the list may call them. Across a wall only if they read finished work only.' },
  { icon: Lock, title: 'Exclusive helpers belong to one agent', text: 'The Coding Engine works for the Coding agent and nobody else.' },
  { icon: BrickWall, title: 'Lane-private helpers never cross a wall', text: 'The Hidden Test Writer never serves the Coding agent, so code is never written just to pass the tests.' },
];

/** The five rules for sharing subagents, in plain words (domain/crew.ts enforces them). */
export function SharingRules() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {RULES.map((r, i) => (
        <Card key={r.title} className="relative overflow-hidden">
          <span className="absolute top-3 right-4 font-display text-[34px] font-extrabold leading-none text-surface-3" aria-hidden="true">
            {i + 1}
          </span>
          <span className={i === 4 ? 'mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--wall)_14%,transparent)] text-wall' : 'mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent'}>
            <r.icon size={18} />
          </span>
          <div className="relative text-[14px] font-bold text-ink">{r.title}</div>
          <p className="relative mt-1 text-[13px] text-ink-2">{r.text}</p>
        </Card>
      ))}
    </div>
  );
}
