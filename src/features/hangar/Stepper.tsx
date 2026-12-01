import { motion } from 'framer-motion';
import {
  BookOpen, Brain, BrickWall, Check, ClipboardCheck, Fuel, IdCard, KeyRound, Rocket, Users, type LucideIcon,
} from 'lucide-react';
import { cn } from '../../ui/cn';

export type StepId = 'start' | 'identity' | 'lane' | 'brain' | 'crew' | 'knowledge' | 'permissions' | 'budget' | 'review';

export interface StepDef {
  id: StepId;
  label: string;
  title: string;
  hint: string;
  icon: LucideIcon;
}

export const STEP_DEFS: StepDef[] = [
  { id: 'start', label: 'Start', title: 'Pick a starting point', hint: 'A template fills in every part. You can change all of it.', icon: Rocket },
  { id: 'identity', label: 'Identity', title: 'Who is it?', hint: 'A name, a look, one sentence on what it does, and a person who owns it.', icon: IdCard },
  { id: 'lane', label: 'Lane', title: 'Which side of the walls?', hint: 'The lane decides what the agent can see and whose work it can never sign off.', icon: BrickWall },
  { id: 'brain', label: 'Brain', title: 'Which brain?', hint: 'Every model call goes through one function, ask_ai(), so the provider can change in one place.', icon: Brain },
  { id: 'crew', label: 'Crew', title: 'Which subagents does it call?', hint: 'Small specialists it can use. Walls decide which ones it may borrow.', icon: Users },
  { id: 'knowledge', label: 'Knowledge', title: 'What goes in its context pack?', hint: 'Agents never see the whole project graph: only a pack sized to the job.', icon: BookOpen },
  { id: 'permissions', label: 'Permissions', title: 'What may it ask to do?', hint: 'Every command has a fixed approval level. Trust never lowers it.', icon: KeyRound },
  { id: 'budget', label: 'Budget', title: 'Budget and triggers', hint: 'How much it may spend, what wakes it, who it hands to and what it must never do.', icon: Fuel },
  { id: 'review', label: 'Review', title: 'Pre-flight check', hint: 'The same checks a team’s agent card gets. Then it joins the floor as a draft.', icon: ClipboardCheck },
];

export function Stepper({ current, done, onGo }: { current: StepId; done: Set<StepId>; onGo: (id: StepId) => void }) {
  const index = STEP_DEFS.findIndex((s) => s.id === current);
  return (
    <nav aria-label="Builder steps" className="-mx-1 overflow-x-auto px-1 pb-1">
      <ol className="flex min-w-max items-center gap-1">
        {STEP_DEFS.map((s, i) => {
          const active = s.id === current;
          const finished = done.has(s.id) && !active;
          const I = s.icon;
          return (
            <li key={s.id} className="flex items-center">
              <button
                type="button"
                onClick={() => onGo(s.id)}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'relative flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[12.5px] font-semibold transition-colors',
                  active ? 'text-ink' : finished ? 'text-ink-2 hover:bg-surface-3' : 'text-muted hover:bg-surface-3 hover:text-ink',
                )}
              >
                {active && <motion.span layoutId="hangar-step" className="absolute inset-0 rounded-xl border border-line bg-surface shadow-card" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <span
                  className={cn('relative flex h-6 w-6 items-center justify-center rounded-lg', finished ? 'bg-good text-white' : active ? 'bg-accent text-accent-ink' : 'bg-surface-3')}
                  aria-hidden="true"
                >
                  {finished ? <Check size={13} strokeWidth={3} /> : <I size={13} />}
                </span>
                <span className="relative">{s.label}</span>
              </button>
              {i < STEP_DEFS.length - 1 && <span className={cn('mx-0.5 h-px w-3', i < index ? 'bg-good' : 'bg-line-2')} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
