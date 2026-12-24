import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, OctagonX, X } from 'lucide-react';
import { useEffect } from 'react';
import { usePlain } from '../store/hooks';
import { useStore } from '../store/useStore';

const ICON = { good: CheckCircle2, info: Info, warn: AlertTriangle, bad: OctagonX } as const;
const COLOR = { good: 'var(--good)', info: 'var(--accent)', warn: 'var(--warn)', bad: 'var(--bad)' } as const;

function Auto({ id }: { id: number }) {
  const dismiss = useStore((s) => s.actions.dismissToast);
  useEffect(() => {
    const t = setTimeout(() => dismiss(id), 5200);
    return () => clearTimeout(t);
  }, [id, dismiss]);
  return null;
}

export function Toaster() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.actions.dismissToast);
  const plain = usePlain();
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-80 flex w-[min(380px,calc(100vw-32px))] flex-col gap-2" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const I = ICON[t.tone];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }}
              className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-pop"
              style={{ borderLeft: `4px solid ${COLOR[t.tone]}` }}
              role="status"
            >
              <Auto id={t.id} />
              <I size={18} style={{ color: COLOR[t.tone] }} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-ink">{plain(t.title)}</div>
                {t.body && <div className="mt-0.5 text-[13px] text-muted">{plain(t.body)}</div>}
              </div>
              <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="rounded-md p-1 text-muted hover:bg-surface-3 hover:text-ink">
                <X size={14} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
