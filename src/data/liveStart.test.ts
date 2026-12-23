import { describe, expect, it } from 'vitest';
import { kpis } from '../store/selectors';
import { liveStart } from './liveStart';
import { buildScenario } from './scenario';

const NOW = Date.UTC(2026, 11, 22, 9, 30);

describe('the empty start (demo data off)', () => {
  const sim = liveStart(NOW);

  it('runs on the real clock and holds no made-up records', () => {
    expect(sim.now).toBe(NOW);
    for (const list of [sim.requests, sim.commandRequests, sim.automations, sim.lessons, sim.tableCards, sim.repos, sim.audit, sim.feed, sim.graph.nodes, sim.graph.edges]) {
      expect(list).toEqual([]);
    }
    expect(sim.switches).toEqual({});
  });

  it('claims no spend, budget or track record nobody measured', () => {
    expect(sim.budgets.length).toBeGreaterThan(0);
    for (const b of sim.budgets) expect([b.monthly, b.spentMTD, b.requestCap]).toEqual([0, 0, 0]);
    for (const a of sim.agents) expect(a.stats.jobsDone).toBe(0);
    const k = kpis(sim);
    expect([k.open, k.atGates, k.agentsWorking, k.spentMTD, k.valueMTD]).toEqual([0, 0, 0, 0, 0]);
  });

  it('shows only the five agents that really run as live; the designed crew stays, as planned', () => {
    expect(sim.agents.filter((a) => a.status === 'live').map((a) => a.id).sort()).toEqual(['architecture', 'coding', 'devops', 'poa', 'testing']);
    expect(sim.agents.filter((a) => a.status !== 'live').every((a) => a.status === 'planned')).toBe(true);
    expect(sim.agents.length).toBe(buildScenario('pilot').agents.length);
  });

  it('claims no helper that nobody has built, nor a right the live agents do not have', () => {
    const live = sim.agents.filter((a) => a.status === 'live');
    for (const id of ['branch-keeper', 'portal-filer', 'rollback-keeper', 'test-runner', 'build-sandbox']) {
      expect(live.some((a) => a.subagentIds.includes(id)), id).toBe(false);
      expect(sim.subagents.find((s) => s.id === id)?.status, id).not.toBe('live');
    }
    for (const id of ['hidden-test-writer', 'coding-engine', 'release-scribe']) expect(sim.subagents.find((s) => s.id === id)?.status, id).toBe('live');
    for (const a of live) expect(a.commandIds, a.id).toEqual(['read_code', 'draft_doc']);
  });

  it('is the same every time apart from the clock', () => {
    expect(liveStart(NOW)).toEqual(sim);
    expect({ ...liveStart(NOW + 60_000), now: NOW }).toEqual(sim);
  });
});
