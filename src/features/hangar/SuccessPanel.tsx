import { motion } from 'framer-motion';
import { ArrowRight, Bot, PartyPopper, RotateCcw } from 'lucide-react';
import { LIFECYCLE } from '../../domain/crew';
import type { Agent } from '../../domain/types';
import { AgentAvatar } from '../../ui/Avatar';
import { Button, LinkButton } from '../../ui/Button';
import { cn } from '../../ui/cn';

const NEXT: Record<string, string> = {
  draft: 'Now. It is on the floor and in the crew map, but runs nothing.',
  trial: 'Next. Replays 20–30 finished requests in a sandbox and is scored against what really happened (aim: 80%+).',
  shadow: 'Then. Works beside people on live requests and only suggests.',
  live: 'Finally. Does the work under the same gates, levels and budgets as every agent.',
  retired: 'One day. Kept for history; its cards and case-file notes stay readable.',
};

/** "New crew member!" — shown after an agent is added from the Hangar or imported from a card. */
export function SuccessPanel({ agent, imported, onAnother }: { agent: Pick<Agent, 'id' | 'name' | 'icon' | 'lane' | 'color' | 'source'>; imported?: boolean; onAnother: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-3xl border border-line bg-surface shadow-pop">
      <div className="relative flex flex-col items-center px-6 pt-8 pb-6 text-center fd-grid">
        <motion.div initial={{ scale: 0.4, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 12 }}>
          <AgentAvatar agent={agent} size="xl" working />
        </motion.div>
        <div className="mt-4 inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.12em] text-accent">
          <PartyPopper size={14} /> New crew member
        </div>
        <h2 className="mt-1 font-display text-[28px] font-extrabold leading-tight text-ink">{agent.name} joined the floor</h2>
        <p className="mt-1 max-w-[52ch] text-[14px] text-muted">
          {imported ? 'Imported from its agent card' : 'Built in the Hangar'} as a draft. Every change is logged in the black box, and the pipeline owner can roll the agent back to an earlier version.
        </p>
      </div>
      <ol className="grid gap-2 border-t border-line bg-surface-2 p-4 sm:grid-cols-5">
        {LIFECYCLE.map((s, i) => (
          <li key={s.id} className={cn('rounded-2xl border p-3', i === 0 ? 'border-accent bg-accent-soft' : 'border-line bg-surface')}>
            <div className="flex items-center gap-2">
              <span className={cn('flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold', i === 0 ? 'bg-accent text-accent-ink' : 'bg-surface-3 text-ink-2')}>{i + 1}</span>
              <span className="font-display text-[15px] font-bold text-ink">{s.label}</span>
            </div>
            <p className="mt-1.5 text-[12px] leading-snug text-muted">{NEXT[s.id] ?? s.plain}</p>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
        <LinkButton to={`/crew/agents/${agent.id}`} variant="primary" icon={<Bot size={15} />}>
          Open its card
        </LinkButton>
        <LinkButton to="/crew" variant="secondary" iconRight={<ArrowRight size={15} />}>
          See it in the crew
        </LinkButton>
        <Button variant="ghost" className="ml-auto" icon={<RotateCcw size={15} />} onClick={onAnother}>
          {imported ? 'Import another' : 'Build another'}
        </Button>
      </div>
    </motion.div>
  );
}
