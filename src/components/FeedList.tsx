import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Bot, CheckCircle2, Cog, OctagonX, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { FeedItem, FeedTone } from '../domain/types';
import { useStore } from '../store/useStore';
import { TimeAgo } from '../ui/Layout';

const TONE: Record<FeedTone, { icon: typeof Bot; color: string; word: string }> = {
  agent: { icon: Bot, color: 'var(--agent)', word: 'Agent' },
  person: { icon: UserRound, color: 'var(--person)', word: 'Person' },
  system: { icon: Cog, color: 'var(--faint)', word: 'System' },
  warn: { icon: AlertTriangle, color: 'var(--warn)', word: 'Heads-up' },
  good: { icon: CheckCircle2, color: 'var(--good)', word: 'Done' },
  bad: { icon: OctagonX, color: 'var(--bad)', word: 'Problem' },
};

/** The live activity stream: who did what, newest first, each linking to its case file. */
export function FeedList({ limit = 10, items: itemsIn, compact }: { limit?: number; items?: FeedItem[]; compact?: boolean }) {
  const feed = useStore((s) => s.sim.feed);
  const items = (itemsIn ?? feed).slice(0, limit);
  if (items.length === 0) return <p className="text-[13px] text-muted">Nothing yet.</p>;
  return (
    <ol className="relative space-y-1">
      <AnimatePresence initial={false}>
        {items.map((f) => {
          const t = TONE[f.tone];
          const I = t.icon;
          const body = (
            <div className="flex items-start gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-surface-2">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${t.color} 16%, transparent)`, color: t.color }} title={t.word}>
                <I size={13} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className={compact ? 'text-[12.5px] leading-snug text-ink-2' : 'text-[13.5px] leading-snug text-ink-2'}>{f.text}</div>
                <TimeAgo at={f.at} className="text-[11.5px] text-faint" />
              </div>
            </div>
          );
          return (
            <motion.li key={f.id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {f.requestId ? <Link to={`/requests/${f.requestId}`}>{body}</Link> : body}
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ol>
  );
}
