import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Clock } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fmtRelative } from '../../../domain/time';
import { useNow } from '../../../store/hooks';
import { cn } from '../../../ui/cn';

export interface CardShellProps {
  badges: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  dueAt?: number;
  /** Link to the case file (or another page) for evidence. */
  link?: { to: string; label: string };
  accent?: string;
  muted?: boolean;
  children?: ReactNode;
}

/** The frame every morning-list card shares: what, why it waits, when it's due, where the evidence is. */
export function CardShell({ badges, title, detail, dueAt, link, accent = 'var(--accent)', muted, children }: CardShellProps) {
  const now = useNow();
  const late = dueAt !== undefined && dueAt < now;
  return (
    <motion.li layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className={cn('relative overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-card', muted && 'opacity-90')}>
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: accent }} aria-hidden="true" />
      <div className="flex flex-wrap items-center gap-2">
        {badges}
        {dueAt !== undefined && (
          <span className={cn('ml-auto inline-flex items-center gap-1 text-[12px] font-semibold', late ? 'text-bad-ink' : 'text-muted')}>
            {late ? <AlertTriangle size={13} aria-hidden="true" /> : <Clock size={13} aria-hidden="true" />}
            {late ? `due ${fmtRelative(dueAt, now)}` : `due ${fmtRelative(dueAt, now)}`}
          </span>
        )}
      </div>
      <div className="mt-2 text-[15px] leading-snug font-bold text-ink">{title}</div>
      {detail && <div className="mt-0.5 text-[13px] text-muted">{detail}</div>}
      {children && <div className="mt-3">{children}</div>}
      {link && (
        <Link to={link.to} className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-accent hover:underline">
          {link.label}
          <ArrowRight size={13} aria-hidden="true" />
        </Link>
      )}
    </motion.li>
  );
}
