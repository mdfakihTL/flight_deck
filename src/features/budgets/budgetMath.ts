import { DEMO_DATA } from '../../config/demoData';
import { endedEarly } from '../../domain/ended';
import { STEPS, stepById } from '../../domain/pipeline';
import { DAY, daysInMonth, fmtDay, istParts, istTime } from '../../domain/time';
import type { Agent, DeptBudget, Era, RequestItem } from '../../domain/types';
import type { SeriesPoint } from '../../ui/charts';

/** Pure helpers for the Budgets screen (no React). */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface MonthContext {
  monthStart: number;
  /** Days since the 1st, with today's fraction (never 0, so rates stay finite). */
  elapsedDays: number;
  dayOfMonth: number;
  daysInMonth: number;
  year: number;
  month: number;
  monthLabel: string;
}

export function monthContext(now: number): MonthContext {
  const p = istParts(now);
  const monthStart = istTime(p.year, p.month, 1);
  return {
    monthStart,
    elapsedDays: Math.max(0.25, (now - monthStart) / DAY),
    dayOfMonth: p.day,
    daysInMonth: daysInMonth(now),
    year: p.year,
    month: p.month,
    monthLabel: MONTHS[p.month - 1] ?? '',
  };
}

export function dayLabel(ctx: MonthContext, day: number): string {
  return `${day} ${ctx.monthLabel}`;
}

/** "Sun 24 Jan" for a day of the current month. */
export function dateOfDay(ctx: MonthContext, day: number): string {
  return fmtDay(istTime(ctx.year, ctx.month, day, 12));
}

export function dailyRate(spent: number, ctx: MonthContext): number {
  return spent / ctx.elapsedDays;
}

export function forecastEnd(spent: number, ctx: MonthContext): number {
  return dailyRate(spent, ctx) * ctx.daysInMonth;
}

/** Day of month the budget runs out at today's pace; null if it lasts the month. */
export function runOutDayOf(b: Pick<DeptBudget, 'monthly' | 'spentMTD'>, ctx: MonthContext): number | null {
  const rate = dailyRate(b.spentMTD, ctx);
  if (rate <= 0 || b.monthly <= 0) return null;
  const day = Math.ceil(b.monthly / rate);
  return day <= ctx.daysInMonth ? Math.max(1, day) : null;
}

/** Plain words about the month's pace, eg "At this pace it runs out on Sun 24 Jan." */
export function paceWords(b: Pick<DeptBudget, 'monthly' | 'spentMTD'>, ctx: MonthContext): string {
  // The demo's agents stop without a budget; the real floor's Cost Meter only limits what somebody set.
  if (b.monthly <= 0) return DEMO_DATA ? 'No budget set: agents won’t start new work for this department.' : 'Only the agents’ daily ceilings limit it until somebody sets a budget.';
  if (b.spentMTD >= b.monthly) return 'Used up for this month: the 100% rule now applies.';
  const day = runOutDayOf(b, ctx);
  if (day === null) return 'At this pace it lasts the whole month.';
  if (day <= ctx.dayOfMonth) return 'At this pace it runs out today.';
  return `At this pace it runs out on ${dateOfDay(ctx, day)}.`;
}

/**
 * Cumulative spend this month (one series), then a straight-line forecast to month end.
 * The last actual point always equals spentMTD, so the chart agrees with the headline number.
 */
export function spendSeries(b: Pick<DeptBudget, 'daily' | 'spentMTD'>, ctx: MonthContext): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  const days = Math.min(b.daily.length, ctx.dayOfMonth);
  let sum = 0;
  for (let i = 0; i < days; i += 1) {
    sum += b.daily[i] ?? 0;
    points.push({ x: dayLabel(ctx, i + 1), y: Math.round(sum) });
  }
  if (days < ctx.dayOfMonth) {
    points.push({ x: dayLabel(ctx, ctx.dayOfMonth), y: Math.round(b.spentMTD) });
  } else if (points.length) {
    const last = points[points.length - 1];
    points[points.length - 1] = { ...last, y: Math.round(Math.max(last.y, b.spentMTD)) };
  }
  const rate = dailyRate(b.spentMTD, ctx);
  for (let d = ctx.dayOfMonth + 1; d <= ctx.daysInMonth; d += 1) {
    points.push({ x: dayLabel(ctx, d), y: Math.round(Math.max(b.spentMTD, rate * d)), forecast: true });
  }
  return points;
}

export interface AgentShare {
  agentId: string;
  value: number;
}

function stepWeights(r: RequestItem): { id: string; w: number }[] {
  // One that ended on the way only went through the steps up to there.
  const closed = (r.status === 'closed' || r.status === 'not_taken') && !endedEarly(r);
  const current = stepById(r.stepId).order;
  return STEPS.filter((s) => s.kind === 'agent' && (closed || s.order <= current)).flatMap((s) => {
    if (s.id === 'build' && r.buildWay === 'A') return [];
    const ids = s.agentIds ?? [];
    const mid = ((s.costRange?.[0] ?? 10) + (s.costRange?.[1] ?? 30)) / 2;
    return ids.map((id) => ({ id, w: mid / Math.max(1, ids.length) }));
  });
}

/**
 * Estimated split of a department's month spend by agent: each charged request's cost is spread
 * over the agent steps it went through (weighted by typical step cost), then scaled to spentMTD.
 * Falls back to the agents' own monthly spend when the department has no charged requests.
 */
export function agentSpendSplit(requests: RequestItem[], agents: Agent[], b: Pick<DeptBudget, 'dept' | 'spentMTD'>): AgentShare[] {
  const known = new Set(agents.filter((a) => a.status !== 'planned' && a.status !== 'retired').map((a) => a.id));
  const weights = new Map<string, number>();
  for (const r of requests) {
    if (r.dept !== b.dept || r.cost <= 0) continue;
    const ws = stepWeights(r).filter((x) => known.has(x.id));
    const total = ws.reduce((s, x) => s + x.w, 0);
    if (!total) continue;
    for (const x of ws) weights.set(x.id, (weights.get(x.id) ?? 0) + (r.cost * x.w) / total);
  }
  if (weights.size === 0) {
    for (const a of agents) if (known.has(a.id) && a.stats.costMonth > 0) weights.set(a.id, a.stats.costMonth);
  }
  const sum = Array.from(weights.values()).reduce((s, v) => s + v, 0);
  if (!sum || b.spentMTD <= 0) return [];
  return Array.from(weights.entries())
    .map(([agentId, w]) => ({ agentId, value: (b.spentMTD * w) / sum }))
    .sort((x, y) => y.value - x.value);
}

export function topCharged(requests: RequestItem[], dept: DeptBudget['dept'], n = 5): RequestItem[] {
  return requests
    .filter((r) => r.dept === dept && r.cost > 0)
    .slice()
    .sort((a, b) => b.cost - a.cost)
    .slice(0, n);
}

export function averageCost(requests: RequestItem[]): number {
  const charged = requests.filter((r) => r.cost > 0);
  if (!charged.length) return 0;
  return charged.reduce((s, r) => s + r.cost, 0) / charged.length;
}

/** The team's plan figures (Blueprint, 3 Dec 2026: 7 agents). Estimates until the Auditor validates the baseline. */
export interface PlanFigures {
  title: string;
  requestsPerMonth: number;
  valuePerMonth: number;
  costPerMonth: number;
  roi: number;
  expectedPerDay: number;
}

export const PLAN: Record<Era, PlanFigures> = {
  pilot: { title: 'Tech pilot · Jan–Mar 2027', requestsPerMonth: 38, valuePerMonth: 136800, costPerMonth: 30200, roi: 4.5, expectedPerDay: 990 },
  scale: { title: 'All of TDRF · from Apr 2027', requestsPerMonth: 130, valuePerMonth: 468000, costPerMonth: 67000, roi: 7.0, expectedPerDay: 2200 },
  company: { title: 'Phase 2 agents · from Jul 2027 (target)', requestsPerMonth: 130, valuePerMonth: 624000, costPerMonth: 90000, roi: 6.9, expectedPerDay: 3000 },
  unified: { title: 'Phase 2 agents · one app (target)', requestsPerMonth: 130, valuePerMonth: 624000, costPerMonth: 90000, roi: 6.9, expectedPerDay: 3000 },
};

/** Expected AI spend per request for the 7 Phase 1 agents (Blueprint: pitched ₹350 for six + ≈₹50 UX/UI). */
export const EXPECTED_PER_REQUEST = 400;
