import { BASE, type HudState, PATHS, type PathKey } from './kgSimData';

/** HUD after step i of a path (i = -1 → the starting state). Same rule as the architecture page. */
export function stateAt(key: PathKey, i: number): HudState {
  let s: HudState = { ...BASE };
  if (i < 0) return s;
  const steps = PATHS[key].steps;
  for (let j = 0; j <= Math.min(i, steps.length - 1); j += 1) {
    const d = steps[j][2];
    s = {
      ...s,
      nodes: s.nodes + (d.dn ?? 0),
      edges: s.edges + (d.de ?? 0),
      latest: d.latest ?? s.latest,
      indexed: d.indexed ?? s.indexed,
      status: d.status ?? s.status,
      schema: d.schema ?? s.schema,
      drift: d.drift ?? s.drift,
      dlq: d.dlq ?? s.dlq,
    };
  }
  return s;
}

/** HUD keys whose value differs between two states (for the flash on change). */
export function changedKeys(a: HudState, b: HudState): (keyof HudState)[] {
  return (Object.keys(b) as (keyof HudState)[]).filter((k) => a[k] !== b[k]);
}

export interface PlayerState {
  path: PathKey;
  /** -1 = not started. */
  index: number;
  playing: boolean;
  speed: 0.5 | 1 | 2;
  /** Set once the last step has been shown in this run. */
  finished: boolean;
}

export type PlayerAction =
  | { type: 'start'; path: PathKey }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'toggle' }
  | { type: 'pause' }
  | { type: 'speed' }
  | { type: 'tick' };

export const INITIAL_PLAYER: PlayerState = { path: 'merge', index: -1, playing: false, speed: 1, finished: false };

function lastIndex(path: PathKey): number {
  return PATHS[path].steps.length - 1;
}

function advance(s: PlayerState): PlayerState {
  const last = lastIndex(s.path);
  if (s.index >= last) return { ...s, playing: false, finished: true };
  const index = s.index + 1;
  return { ...s, index, finished: index >= last, playing: index >= last ? false : s.playing };
}

/** Pure playback reducer: play a path, step through it, pause, change speed. */
export function playerReducer(s: PlayerState, a: PlayerAction): PlayerState {
  switch (a.type) {
    case 'start':
      return { ...s, path: a.path, index: 0, playing: true, finished: lastIndex(a.path) === 0 };
    case 'next':
      return advance({ ...s, playing: false });
    case 'back':
      return { ...s, playing: false, index: Math.max(0, s.index - 1), finished: false };
    case 'pause':
      return { ...s, playing: false };
    case 'toggle':
      if (s.playing) return { ...s, playing: false };
      if (s.index < 0 || s.index >= lastIndex(s.path)) return { ...s, index: 0, playing: true, finished: false };
      return { ...s, playing: true };
    case 'speed': {
      const order: PlayerState['speed'][] = [1, 2, 0.5];
      return { ...s, speed: order[(order.indexOf(s.speed) + 1) % order.length] };
    }
    case 'tick':
      return s.playing ? advance(s) : s;
    default:
      return s;
  }
}

/** Nodes already passed on the current path (for the "done" marks). */
export function visitedIds(path: PathKey, index: number): Set<string> {
  return new Set(PATHS[path].steps.slice(0, Math.max(0, index)).map((st) => st[0]));
}

export function pathNodeIds(path: PathKey): Set<string> {
  return new Set(PATHS[path].steps.map((st) => st[0]));
}

export const STEP_MS = 1700;
