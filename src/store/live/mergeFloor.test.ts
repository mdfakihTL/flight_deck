import { describe, expect, it } from 'vitest';
import { liveStart } from '../../data/liveStart';
import { FloorShape, OneRequestShape } from '../../integrations/floorShapes';
import { NOW, serverAgent, serverFloor, serverMessage, serverRequest } from '../../test/floorFixtures';
import { inboxFor, kpis } from '../selectors';
import { personaById } from '../../data/people';
import { mergeFloor, mergeMessages, mergeRequest } from './mergeFloor';

const floor = (over = {}) => FloorShape.parse(serverFloor(over));

describe('what the server says, in the state every screen reads', () => {
  it('fills the board, the inbox and the numbers', () => {
    const sim = mergeFloor(liveStart(NOW), floor(), NOW);
    expect(kpis(sim)).toMatchObject({ open: 1, atGates: 1 });
    expect(inboxFor(sim, personaById('rohan')!).map((i) => [i.kind, i.gate, i.canAct])).toEqual([['gate', 'H1', true]]);
    expect(inboxFor(sim, personaById('kabir')!)).toEqual([]);
  });

  it('takes status, money and track record of the agents that run, and leaves the designs alone', () => {
    const stats = { jobsDone: 120, readbackMatch: 1, firstPass: 1, avgMinutes: 2, costToday: 5, costMonth: 50, tokensMonth: 1000, active: 0 };
    const sim = mergeFloor(liveStart(NOW), floor({ agents: [serverAgent('coding', { status: 'paused', dailyCeiling: 500, stats })] }), NOW);
    expect(sim.agents.find((a) => a.id === 'coding')).toMatchObject({ status: 'paused', trust: 100, budget: { dailyCeiling: 500, perJobCap: 150 }, stats: { jobsDone: 120 } });
    expect(sim.agents.find((a) => a.id === 'security')?.status).toBe('planned');
    expect(sim.subagents.find((s) => s.id === 'dup-finder')).toMatchObject({ status: 'live', callsMonth: 3 });
    for (const id of ['branch-keeper', 'portal-filer']) expect(sim.subagents.find((s) => s.id === id)?.status, id).toBe('planned');
  });

  it('keeps the whole case file somebody opened when the list brings only the last messages', () => {
    const all = [1, 2, 3, 4].map((n) => serverMessage(n));
    const opened = mergeRequest(liveStart(NOW), OneRequestShape.parse({ request: serverRequest({ messages: all }), names: { 'jira-9': 'Priya from Jira' } }), NOW);
    const sim = mergeFloor(opened, floor({ requests: [serverRequest({ stepId: 'spec', stepState: 'working', messages: [serverMessage(4), serverMessage(10)] })] }), NOW);
    expect(sim.requests[0].messages.map((m) => m.id)).toEqual(['m1', 'm2', 'm3', 'm4', 'm10']);
    expect(sim.requests[0].stepId).toBe('spec');
    expect(sim.names).toEqual({ 'jira-9': 'Priya from Jira' });
    expect(mergeMessages([], [])).toEqual([]);
  });

  it('a request the server no longer shows is gone here too', () => {
    const sim = mergeFloor(liveStart(NOW), floor(), NOW);
    expect(mergeFloor(sim, floor({ requests: [] }), NOW).requests).toEqual([]);
  });
});
