import { motion } from 'framer-motion';
import { Bot, Moon, UserRound } from 'lucide-react';
import { cn } from '../../ui/cn';
import { useCalm } from './reveal';

const HOURS = Array.from({ length: 24 }, (_, h) => h);

function label(h: number): string {
  if (h === 0) return '12a';
  if (h === 12) return '12p';
  return h < 12 ? `${h}` : `${h - 12}`;
}

/**
 * A 24-hour strip. "today": only 9 AM–6 PM moves (people). "tomorrow": people still work
 * 9–6 and decide, agents fill every hour.
 */
export function DayBar({ mode }: { mode: 'today' | 'tomorrow' }) {
  const calm = useCalm();
  return (
    <div>
      <div className="flex gap-0.75" role="img" aria-label={mode === 'today' ? 'Work moves only from 9 AM to 6 PM: 15 hours a day nothing happens.' : 'Agents work all 24 hours; people still work 9 AM to 6 PM and make the decisions.'}>
        {HOURS.map((h) => {
          const office = h >= 9 && h < 18;
          const lit = mode === 'tomorrow' || office;
          const color = office ? 'var(--person)' : 'var(--agent)';
          return (
            <motion.span
              key={h}
              className={cn('relative h-14 flex-1 overflow-hidden rounded-[5px] border', lit ? 'border-transparent' : 'border-line bg-surface-3')}
              style={lit ? { background: office && mode === 'tomorrow' ? `linear-gradient(180deg, ${color} 0 55%, var(--agent) 55% 100%)` : color } : undefined}
              initial={calm ? false : { opacity: 0, scaleY: 0.3 }}
              whileInView={calm ? undefined : { opacity: 1, scaleY: 1 }}
              viewport={{ once: true }}
              transition={{ delay: h * 0.025, duration: 0.35 }}
            >
              {!lit && <span className="absolute inset-x-0 bottom-1 text-center text-[9px] font-bold text-faint">z</span>}
            </motion.span>
          );
        })}
      </div>
      <div className="mt-1 flex gap-0.75 text-[10px] text-faint" aria-hidden="true">
        {HOURS.map((h) => (
          <span key={h} className="flex-1 text-center">
            {h % 3 === 0 ? label(h) : ''}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-person" aria-hidden="true" />
          <UserRound size={13} aria-hidden="true" /> People, 9 AM – 6 PM
        </span>
        {mode === 'tomorrow' ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-agent" aria-hidden="true" />
            <Bot size={13} aria-hidden="true" /> Agents, all 24 hours
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-line bg-surface-3" aria-hidden="true" />
            <Moon size={13} aria-hidden="true" /> Nothing moves for 15 hours
          </span>
        )}
      </div>
    </div>
  );
}
