import { motion } from 'framer-motion';
import { Code2, Cpu, Database, MessagesSquare, ShieldCheck } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { techForPath, type ScreenTech as Tech } from '../features/expert/screenTech';
import { useExpert } from '../store/hooks';

const ROWS: { key: keyof Omit<Tech, 'path'>; label: string; icon: typeof Cpu }[] = [
  { key: 'runsOn', label: 'Runs on', icon: Cpu },
  { key: 'data', label: 'Data', icon: Database },
  { key: 'messages', label: 'Messages', icon: MessagesSquare },
  { key: 'rules', label: 'Rules enforced', icon: ShieldCheck },
];

/** Expert view only: how the current screen works in the real build. */
export function ScreenTech() {
  const expert = useExpert();
  const { pathname } = useLocation();
  const tech = techForPath(pathname);
  if (!expert || !tech) return null;
  return (
    <motion.section
      key={tech.path}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="Under the hood"
      className="mb-6 rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--accent)_45%,transparent)] bg-surface-2 p-4"
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-widest text-accent">
          <Code2 size={14} aria-hidden="true" /> Under the hood
        </span>
        <span className="text-[12px] text-muted">Expert view: how this screen works in the real build. Simple view hides this.</span>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {ROWS.map(({ key, label, icon: I }) => (
          <div key={key} className="rounded-xl border border-line bg-surface p-3">
            <dt className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-faint">
              <I size={13} aria-hidden="true" /> {label}
            </dt>
            <dd className="mt-1 text-[13px] leading-snug text-ink-2">{tech[key]}</dd>
          </div>
        ))}
      </dl>
    </motion.section>
  );
}
