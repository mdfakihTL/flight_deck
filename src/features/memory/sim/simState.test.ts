import { describe, expect, it } from 'vitest';
import { BASE, N, PATHS, PATH_ORDER, STAGES } from './kgSimData';
import { changedKeys, INITIAL_PLAYER, pathNodeIds, playerReducer, stateAt, visitedIds } from './simState';

describe('graph update simulator data', () => {
  it('every path step and stage points at a known node', () => {
    for (const key of PATH_ORDER) {
      for (const [id] of PATHS[key].steps) expect(N[id], `${key}:${id}`).toBeDefined();
    }
    for (const stage of STAGES) for (const id of stage.ids) expect(N[id], id).toBeDefined();
    expect(STAGES.flatMap((s) => s.ids)).toHaveLength(Object.keys(N).length);
  });
});

describe('stateAt', () => {
  it('starts from the base and applies deltas in order', () => {
    expect(stateAt('merge', -1)).toEqual(BASE);
    const end = stateAt('merge', PATHS.merge.steps.length - 1);
    expect(end.indexed).toBe('4be21c9');
    expect(end.status).toBe('synced');
    expect(end.nodes).toBe(BASE.nodes + 6);
    expect(end.edges).toBe(BASE.edges + 11);
  });

  it('a failed run keeps the last good graph', () => {
    const end = stateAt('fail', PATHS.fail.steps.length - 1);
    expect(end.indexed).toBe(BASE.indexed);
    expect(end.latest).toBe('c71a05b');
    expect(end.status).toBe('failed');
    expect(end.dlq).toBe(1);
  });

  it('reports which tiles changed', () => {
    expect(changedKeys(stateAt('schema', 2), stateAt('schema', 3))).toEqual(['drift']);
  });
});

describe('playerReducer', () => {
  it('plays a path to the end and stops', () => {
    let s = playerReducer(INITIAL_PLAYER, { type: 'start', path: 'docs' });
    expect(s).toMatchObject({ path: 'docs', index: 0, playing: true });
    for (let i = 0; i < 20; i += 1) s = playerReducer(s, { type: 'tick' });
    expect(s.index).toBe(PATHS.docs.steps.length - 1);
    expect(s.playing).toBe(false);
    expect(s.finished).toBe(true);
  });

  it('steps, pauses, replays and cycles speed', () => {
    let s = playerReducer(INITIAL_PLAYER, { type: 'start', path: 'merge' });
    s = playerReducer(s, { type: 'next' });
    expect(s).toMatchObject({ index: 1, playing: false });
    s = playerReducer(s, { type: 'back' });
    expect(s.index).toBe(0);
    s = playerReducer(s, { type: 'back' });
    expect(s.index).toBe(0);
    s = playerReducer(s, { type: 'toggle' });
    expect(s.playing).toBe(true);
    s = playerReducer(s, { type: 'pause' });
    expect(playerReducer(s, { type: 'tick' })).toBe(s);
    expect(playerReducer(s, { type: 'speed' }).speed).toBe(2);
    expect(playerReducer(playerReducer(s, { type: 'speed' }), { type: 'speed' }).speed).toBe(0.5);
    const end = { ...s, index: PATHS.merge.steps.length - 1 };
    expect(playerReducer(end, { type: 'toggle' })).toMatchObject({ index: 0, playing: true });
  });

  it('knows which nodes are on the path and already passed', () => {
    expect(pathNodeIds('schema').has('schemas')).toBe(true);
    expect(pathNodeIds('merge').has('schemas')).toBe(false);
    expect(Array.from(visitedIds('merge', 2))).toEqual(['codecommit', 'eventbridge']);
  });
});
