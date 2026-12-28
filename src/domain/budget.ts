import { clamp } from './format';
import type { BudgetPolicy, DeptBudget, OrgBudget, Priority } from './types';

/**
 * Department AI budgets.
 *
 * Gap filled: the designs said what agents cost but not who pays or what happens when the
 * money runs out. FlightDeck's rules:
 *  - A request's agent cost is charged to the department that raised it.
 *  - Platform work (graph indexing, nightly scans) is charged to the Technology platform line.
 *  - Alerts at 50%, 80% and 100% of the month's budget.
 *  - At 100% the department's policy applies; urgent work always continues within the agent ceiling.
 *  - Every agent stops for the day at its daily ceiling (₹1,000 by default) and resumes at midnight.
 */

export type BudgetHealth = 'ok' | 'watch' | 'warn' | 'over';

export const ALERT_STEPS = [0.5, 0.8, 1] as const;

/** The most rupees a day anyone can set as one agent’s ceiling, on every screen and in every agent card. */
export const MAX_DAILY_CEILING = 5000;

export function usedRatio(b: Pick<DeptBudget, 'monthly' | 'spentMTD'>): number {
  if (b.monthly <= 0) return 1;
  return b.spentMTD / b.monthly;
}

/** No monthly amount: nobody set this budget, which is not the same as used up. */
export function isUnset(b: Pick<DeptBudget, 'monthly'>): boolean {
  return b.monthly <= 0;
}

export function healthOf(ratio: number): BudgetHealth {
  if (ratio >= 1) return 'over';
  if (ratio >= 0.8) return 'warn';
  if (ratio >= 0.5) return 'watch';
  return 'ok';
}

/** Straight-line forecast to month end from the spend so far. */
export function forecastMonthEnd(spentMTD: number, dayOfMonth: number, daysInMonth: number): number {
  if (dayOfMonth <= 0) return spentMTD;
  return (spentMTD / dayOfMonth) * daysInMonth;
}

/** Day of month (1-based) on which the budget runs out at today's pace, or null if it lasts. */
export function runOutDay(b: Pick<DeptBudget, 'monthly' | 'spentMTD'>, dayOfMonth: number, daysInMonth: number): number | null {
  if (dayOfMonth <= 0 || b.spentMTD <= 0) return null;
  const perDay = b.spentMTD / dayOfMonth;
  const day = Math.ceil(b.monthly / perDay);
  return day <= daysInMonth ? day : null;
}

export interface SpendDecision {
  allowed: boolean;
  reason?: string;
}

/** May an agent spend more on this request right now? */
export function maySpend(
  b: Pick<DeptBudget, 'monthly' | 'spentMTD' | 'policy'>,
  priority: Priority,
): SpendDecision {
  if (usedRatio(b) < 1) return { allowed: true };
  if (priority === 'urgent') return { allowed: true, reason: 'Budget used up, but urgent work continues within the agent ceiling.' };
  const byPolicy: Record<BudgetPolicy, SpendDecision> = {
    pause_non_urgent: { allowed: false, reason: 'Department budget used up: non-urgent work waits for a top-up or the 1st.' },
    ask_head: { allowed: false, reason: 'Department budget used up: waiting for the department head to approve more.' },
    soft_limit: { allowed: true, reason: 'Over budget on a soft limit: work continues and Finance is told daily.' },
  };
  return byPolicy[b.policy];
}

export const POLICY_INFO: Record<BudgetPolicy, { label: string; plain: string }> = {
  pause_non_urgent: { label: 'Pause non-urgent work', plain: 'At 100%, only urgent requests keep moving until a top-up.' },
  ask_head: { label: 'Ask the department head', plain: 'At 100%, work holds and the head gets a one-tap top-up card.' },
  soft_limit: { label: 'Soft limit', plain: 'Work continues over budget; Finance gets a daily note.' },
};

export function agentMaySpend(costToday: number, ceiling: number): SpendDecision {
  if (costToday < ceiling) return { allowed: true };
  return { allowed: false, reason: 'Agent reached its daily ceiling; it rests until midnight.' };
}

/** Spread a new monthly total across departments in proportion (used by the rebalance slider). */
export function rebalance(budgets: DeptBudget[], deptId: string, newMonthly: number): DeptBudget[] {
  return budgets.map((b) => (b.dept === deptId ? { ...b, monthly: Math.max(0, Math.round(newMonthly)) } : b));
}

export function totalMonthly(budgets: DeptBudget[]): number {
  return budgets.reduce((s, b) => s + b.monthly, 0);
}

export function totalSpent(budgets: DeptBudget[], org?: OrgBudget): number {
  return budgets.reduce((s, b) => s + b.spentMTD, 0) + (org?.platformSpentMTD ?? 0);
}

export function tokensToRupees(tokens: number, ratePerMTokens: number): number {
  return (tokens / 1_000_000) * ratePerMTokens;
}

export function rupeesToTokens(rupees: number, ratePerMTokens: number): number {
  return Math.round((rupees / ratePerMTokens) * 1_000_000);
}

/** Value created: hours back × ₹450, the AIdeathon rate card's loaded staff time (ops). Finance to confirm it for Tech. */
export const RUPEES_PER_PERSON_HOUR = 450;
export const HOURS_SAVED_PER_REQUEST = 8;

export function valueOf(requestsDone: number): number {
  return requestsDone * HOURS_SAVED_PER_REQUEST * RUPEES_PER_PERSON_HOUR;
}

export function roi(value: number, cost: number): number {
  if (cost <= 0) return 0;
  return value / cost;
}

export function fuelPercent(b: Pick<DeptBudget, 'monthly' | 'spentMTD'>): number {
  return clamp(1 - usedRatio(b), 0, 1);
}
