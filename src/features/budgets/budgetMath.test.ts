import { describe, expect, it } from 'vitest';
import { buildScenario } from '../../data/scenario';
import { istTime } from '../../domain/time';
import { agentSpendSplit, averageCost, EXPECTED_PER_REQUEST, forecastEnd, monthContext, paceWords, PLAN, runOutDayOf, spendSeries, topCharged } from './budgetMath';

const NOON_18_JAN = istTime(2027, 1, 18, 12);

describe('budget maths', () => {
  it('builds a month context in IST', () => {
    const ctx = monthContext(NOON_18_JAN);
    expect(ctx.dayOfMonth).toBe(18);
    expect(ctx.daysInMonth).toBe(31);
    expect(ctx.elapsedDays).toBeCloseTo(17.5, 5);
    expect(ctx.monthLabel).toBe('Jan');
  });

  it('forecasts a straight line and finds the run-out day', () => {
    const ctx = monthContext(NOON_18_JAN);
    expect(forecastEnd(1750, ctx)).toBeCloseTo(3100, 0);
    expect(runOutDayOf({ monthly: 2000, spentMTD: 1750 }, ctx)).toBe(20);
    expect(runOutDayOf({ monthly: 9000, spentMTD: 1750 }, ctx)).toBeNull();
    expect(paceWords({ monthly: 9000, spentMTD: 1750 }, ctx)).toMatch(/whole month/);
    expect(paceWords({ monthly: 2000, spentMTD: 1750 }, ctx)).toMatch(/runs out on Wed 20 Jan/);
    expect(paceWords({ monthly: 1000, spentMTD: 1750 }, ctx)).toMatch(/Used up/);
    expect(paceWords({ monthly: 0, spentMTD: 0 }, ctx)).toMatch(/No budget/);
  });

  it('series: cumulative actuals end at spentMTD, then a dashed forecast to month end', () => {
    const ctx = monthContext(NOON_18_JAN);
    const daily = Array.from({ length: 17 }, () => 100);
    const pts = spendSeries({ daily, spentMTD: 1750 }, ctx);
    const actual = pts.filter((p) => !p.forecast);
    const forecast = pts.filter((p) => p.forecast);
    expect(actual).toHaveLength(18);
    expect(actual[16].y).toBe(1700);
    expect(actual[17]).toEqual({ x: '18 Jan', y: 1750 });
    expect(forecast).toHaveLength(13);
    expect(forecast[forecast.length - 1].x).toBe('31 Jan');
    const today = spendSeries({ daily: [...daily, 20], spentMTD: 1750 }, ctx);
    expect(today.filter((p) => !p.forecast)).toHaveLength(18);
    expect(today.filter((p) => !p.forecast)[17].y).toBe(1750);
    expect(spendSeries({ daily: [], spentMTD: 0 }, monthContext(istTime(2027, 2, 1, 10)))[0]).toEqual({ x: '1 Feb', y: 0 });
  });

  it('splits a department’s spend by agent and lists what it was charged for', () => {
    const sim = buildScenario('pilot');
    const ops = sim.budgets.find((b) => b.dept === 'ops')!;
    const split = agentSpendSplit(sim.requests, sim.agents, ops);
    expect(split.length).toBeGreaterThan(3);
    expect(split.reduce((s, x) => s + x.value, 0)).toBeCloseTo(ops.spentMTD, 3);
    expect(split[0].value).toBeGreaterThanOrEqual(split[split.length - 1].value);
    const tech = sim.budgets.find((b) => b.dept === 'tech')!;
    const fallback = agentSpendSplit(sim.requests, sim.agents, tech);
    expect(fallback.reduce((s, x) => s + x.value, 0)).toBeCloseTo(tech.spentMTD, 3);
    const top = topCharged(sim.requests, 'ops', 3);
    expect(top).toHaveLength(3);
    expect(top[0].cost).toBeGreaterThanOrEqual(top[1].cost);
    expect(averageCost(sim.requests)).toBeGreaterThan(0);
    expect(averageCost([])).toBe(0);
  });

  it('charges a stopped request only to the agents it came to', () => {
    const sim = buildScenario('pilot');
    const ops = sim.budgets.find((b) => b.dept === 'ops')!;
    const one = sim.requests.find((r) => r.dept === 'ops' && r.cost > 0)!;
    const agentsOf = (over: Partial<typeof one>) => agentSpendSplit([{ ...one, buildWay: 'B', ...over }], sim.agents, ops).map((x) => x.agentId);
    expect(agentsOf({ stepId: 'close', status: 'closed', outcome: 'Released and closed' })).toContain('coding');
    expect(agentsOf({ stepId: 'spec', status: 'not_taken', outcome: 'Stopped' })).toContain('specs');
    expect(agentsOf({ stepId: 'spec', status: 'not_taken', outcome: 'Stopped' })).not.toContain('coding');
  });

  it('plan figures match the Blueprint (7 agents)', () => {
    expect(PLAN.pilot.roi).toBe(4.5);
    expect(PLAN.pilot.costPerMonth).toBe(38 * EXPECTED_PER_REQUEST + 15_000);
    expect(PLAN.pilot.roi).toBeCloseTo(PLAN.pilot.valuePerMonth / PLAN.pilot.costPerMonth, 1);
    expect(PLAN.scale.roi).toBeCloseTo(PLAN.scale.valuePerMonth / PLAN.scale.costPerMonth, 1);
    expect(Math.round((PLAN.pilot.costPerMonth * 12) / 365)).toBe(993);
  });
});
