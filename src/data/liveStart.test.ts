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

  it('shows only the agents that really run as live; the designed crew stays, as planned', () => {
    expect(sim.agents.filter((a) => a.status === 'live').map((a) => a.id).sort()).toEqual(['coding', 'context-agent', 'devops', 'intake', 'requirements', 'specs', 'testing', 'uxui']);
    expect(sim.agents.filter((a) => a.status !== 'live').every((a) => a.status === 'planned')).toBe(true);
    expect(sim.agents.length).toBe(buildScenario('pilot').agents.length);
    expect(sim.agents.some((a) => a.id === 'poa' || a.id === 'architecture')).toBe(false);
  });

  it('says what the agents really run on, and lets the server say which subagents run', () => {
    for (const a of sim.agents.filter((x) => x.status === 'live')) {
      expect([a.model.provider, a.model.model]).toEqual(['open-webui', 'Gemini 3.8 Flash']);
      expect(a.model.note).toContain(`fd-${a.id}`);
    }
    expect(sim.subagents.find((s) => s.id === 'brd-check')?.model?.note).toContain('fd-sub-brd-check');
    expect(sim.subagents.every((s) => s.status === 'planned' && s.callsMonth === 0)).toBe(true);
  });

  it('is the same every time apart from the clock', () => {
    expect(liveStart(NOW)).toEqual(sim);
    expect({ ...liveStart(NOW + 60_000), now: NOW }).toEqual(sim);
  });
});
