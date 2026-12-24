import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildScenario } from '../data/scenario';
import { restoreDemoData, setDemoDataForImports } from '../test/demoData';

/** The store as it starts with the demo data off (unit tests run with it on, so the modules load afresh here). */
async function liveStore() {
  setDemoDataForImports(false);
  return (await import('./useStore')).useStore;
}

const DEMO_KEY = 'flightdeck:session:v3';
const LIVE_KEY = 'flightdeck:session:live:v2';

describe('the store with the demo data off', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
    restoreDemoData();
  });

  it('starts empty, on the real clock', async () => {
    const store = await liveStore();
    expect(store.getState().sim.requests).toEqual([]);
    expect(Math.abs(store.getState().sim.now - Date.now())).toBeLessThan(10_000);
  });

  it('never picks up a demo session saved in this browser, and leaves it there for later', async () => {
    const demo = buildScenario('pilot');
    const saved = JSON.stringify({ version: demo.version, sim: demo, personaId: 'rohan', missionsDone: ['m-po-triage'], clock: { playing: true, perSecond: 1 } });
    window.localStorage.setItem(DEMO_KEY, saved);
    const store = await liveStore();
    expect(store.getState().sim.requests).toEqual([]);
    store.getState().actions.setPersona('neha');
    store.getState().actions.resetDemo();
    expect(window.localStorage.getItem(DEMO_KEY)).toBe(saved);
  });

  it('does not simulate: no night to skip, no phase to jump to, no missions', async () => {
    const store = await liveStore();
    const before = store.getState().sim;
    const { skipNight, jumpHours, setEra, emit } = store.getState().actions;
    skipNight();
    jumpHours(15);
    setEra('company');
    emit({ type: 'atlas.query', data: { q: 'q1' } });
    expect(store.getState().sim.era).toBe('pilot');
    expect(store.getState().sim.now).toBe(before.now);
    expect(store.getState().sim.requests).toEqual([]);
    expect(store.getState().missionsDone).toEqual([]);
    expect(store.getState().nightReportOpen).toBe(false);
  });

  it('keeps time with the real clock and invents no work while it runs', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-22T09:00:00Z'));
    const store = await liveStore();
    vi.setSystemTime(new Date('2026-12-22T09:05:00Z'));
    store.getState().actions.advanceReal(300);
    expect(store.getState().sim.now).toBe(Date.parse('2026-12-22T09:05:00Z'));
    expect(store.getState().sim.requests).toEqual([]);
    expect(store.getState().sim.feed).toEqual([]);
    expect(store.getState().sim.budgets.every((b) => b.spentMTD === 0)).toBe(true);
  });

  it('reopens its own saved session: what people set stays, the clock moves to now', async () => {
    const { sim } = (await liveStore()).getState();
    const saved = { version: sim.version, sim: { ...sim, now: 1_000, org: { ...sim.org, monthlyCap: 5_000 } }, personaId: 'neha', missionsDone: [], clock: { playing: true, perSecond: 1 } };
    window.localStorage.setItem(LIVE_KEY, JSON.stringify(saved));
    const again = (await liveStore()).getState();
    expect(again.sim.org.monthlyCap).toBe(5_000);
    expect(Math.abs(again.sim.now - Date.now())).toBeLessThan(10_000);
  });
});
