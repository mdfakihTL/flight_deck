import { AlertTriangle, CheckCircle2, Gauge, OctagonX, type LucideIcon } from 'lucide-react';
import { healthOf, type BudgetHealth } from '../../domain/budget';
import { cn } from '../../ui/cn';

export interface HealthInfo {
  label: string;
  plain: string;
  color: string;
  icon: LucideIcon;
}

/** Status words for the 50 / 80 / 100% thresholds. Always icon + word, never colour alone. */
export const HEALTH: Record<BudgetHealth, HealthInfo> = {
  ok: { label: 'Plenty left', plain: 'Under half of the month’s budget used.', color: 'var(--good)', icon: CheckCircle2 },
  watch: { label: 'Half used', plain: 'Passed 50%: the department head got a heads-up.', color: 'var(--warn)', icon: Gauge },
  warn: { label: 'Running low', plain: 'Passed 80%: Finance and the department head were alerted.', color: 'var(--serious)', icon: AlertTriangle },
  over: { label: 'Used up', plain: 'Reached 100%: the department’s rule for a full tank applies.', color: 'var(--bad)', icon: OctagonX },
};

export function healthColor(ratio: number): string {
  return HEALTH[healthOf(ratio)].color;
}

export function HealthBadge({ ratio, className }: { ratio: number; className?: string }) {
  const h = HEALTH[healthOf(ratio)];
  const I = h.icon;
  return (
    <span
      className={cn('inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-semibold whitespace-nowrap text-ink', className)}
      style={{ borderColor: `color-mix(in srgb, ${h.color} 50%, transparent)`, background: `color-mix(in srgb, ${h.color} 14%, transparent)` }}
      title={h.plain}
    >
      <I size={13} style={{ color: h.color }} aria-hidden="true" />
      {h.label}
    </span>
  );
}
