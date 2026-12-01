import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Accent stripe colour along the top (any CSS colour, eg var(--build)). */
  accent?: string;
  /** Raise on hover (for clickable cards). */
  interactive?: boolean;
  padded?: boolean;
  glow?: boolean;
}

export function Card({ accent, interactive, padded = true, glow, className, style, children, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'relative rounded-2xl border border-line bg-surface shadow-card',
        padded && 'p-5',
        interactive && 'transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-line-2 hover:shadow-pop cursor-pointer',
        glow && 'dark:shadow-glow',
        className,
      )}
      style={accent ? { ...style, borderTopColor: accent, borderTopWidth: 3 } : style}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface CardHeaderProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  subtitle?: ReactNode;
  className?: string;
}

export function CardHeader({ title, eyebrow, icon, actions, subtitle, className }: CardHeaderProps) {
  return (
    <div className={cn('mb-4 flex items-start gap-3', className)}>
      {icon && <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-3 text-ink-2">{icon}</div>}
      <div className="min-w-0 flex-1">
        {eyebrow && <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">{eyebrow}</div>}
        <h3 className="font-display text-[17px] font-bold leading-tight text-ink">{title}</h3>
        {subtitle && <p className="mt-1 text-[13.5px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
