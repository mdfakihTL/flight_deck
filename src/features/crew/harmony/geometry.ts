import type { Lane, SubagentScope } from '../../../domain/types';

/**
 * Pure layout maths for the crew map (viewBox 1000 × 800, centre 500,400).
 * Rings, from the centre out: Flight Control hub → shared memory → lane-private helpers →
 * main agents in their lane sectors (with exclusive subagents orbiting) → lane names → shared subagents.
 */

export const VB = { w: 1000, h: 800, cx: 500, cy: 400 } as const;

export const R = {
  hub: 46,
  memory: 92,
  laneIn: 118,
  restricted: 150,
  agent: 210,
  agentIn: 192,
  agentOut: 252,
  moon: 36,
  laneOut: 302,
  label: 318,
  shared: 356,
} as const;

/** Clockwise order of the sectors; walls stand between consecutive walled lanes. */
export const MAP_LANES: Lane[] = ['business', 'build', 'test', 'uat', 'platform'];
export const WALLED: Lane[] = ['business', 'build', 'test', 'uat'];

const START_ANGLE = -204;

export interface Pt {
  x: number;
  y: number;
}

export function polar(r: number, deg: number): Pt {
  const a = (deg * Math.PI) / 180;
  return { x: VB.cx + r * Math.cos(a), y: VB.cy + r * Math.sin(a) };
}

export interface Sector {
  lane: Lane;
  a0: number;
  a1: number;
  mid: number;
}

export interface MapAgentIn {
  id: string;
  lane: Lane;
}

export interface MapSubIn {
  id: string;
  lane: Lane | 'any';
  scope: SubagentScope;
  ownerAgentId?: string;
}

export interface AgentSlot {
  id: string;
  x: number;
  y: number;
  angle: number;
  r: number;
}

export interface SubSlot {
  id: string;
  ring: 'orbit' | 'lane' | 'shared';
  x: number;
  y: number;
  ownerId?: string;
  /** For orbiting moons: angle around the owner (degrees). */
  orbitAngle?: number;
}

export interface WallLine {
  angle: number;
  between: [Lane, Lane];
  from: Pt;
  to: Pt;
  icon: Pt;
}

export interface MemoryNode {
  id: 'graph' | 'case' | 'lessons';
  label: string;
  angle: number;
  x: number;
  y: number;
}

export interface Layout {
  sectors: Sector[];
  walls: WallLine[];
  agents: Record<string, AgentSlot>;
  subs: Record<string, SubSlot>;
  memory: MemoryNode[];
}

function sectorWeights(agents: MapAgentIn[]): Record<Lane, number> {
  const counts: Record<Lane, number> = { business: 0, build: 0, test: 0, uat: 0, platform: 0 };
  for (const a of agents) counts[a.lane] += 1;
  const min: Record<Lane, number> = { business: 1.3, build: 1.3, test: 1.7, uat: 1.2, platform: 1.2 };
  return Object.fromEntries(MAP_LANES.map((l) => [l, Math.max(min[l], counts[l]) + 0.55])) as Record<Lane, number>;
}

export function layoutSectors(agents: MapAgentIn[]): Sector[] {
  const w = sectorWeights(agents);
  const total = MAP_LANES.reduce((s, l) => s + w[l], 0);
  let a = START_ANGLE;
  return MAP_LANES.map((lane) => {
    const span = (360 * w[lane]) / total;
    const sector = { lane, a0: a, a1: a + span, mid: a + span / 2 };
    a += span;
    return sector;
  });
}

function placeAgents(agents: MapAgentIn[], sectors: Sector[]): Record<string, AgentSlot> {
  const out: Record<string, AgentSlot> = {};
  for (const s of sectors) {
    const mine = agents.filter((a) => a.lane === s.lane);
    const n = mine.length;
    const span = s.a1 - s.a0;
    mine.forEach((a, i) => {
      const angle = s.a0 + (span * (i + 0.5)) / n;
      const r = n <= 4 ? R.agent : i % 2 === 0 ? R.agentIn : R.agentOut;
      out[a.id] = { id: a.id, angle, r, ...polar(r, angle) };
    });
  }
  return out;
}

function placeSubs(subs: MapSubIn[], sectors: Sector[], agentSlots: Record<string, AgentSlot>): Record<string, SubSlot> {
  const out: Record<string, SubSlot> = {};
  const moons = subs.filter((s) => s.scope === 'exclusive' && s.ownerAgentId && agentSlots[s.ownerAgentId]);
  const byOwner = new Map<string, MapSubIn[]>();
  for (const m of moons) byOwner.set(m.ownerAgentId as string, [...(byOwner.get(m.ownerAgentId as string) ?? []), m]);
  for (const [owner, list] of byOwner) {
    const slot = agentSlots[owner];
    list.forEach((m, j) => {
      const orbitAngle = -90 + (360 * j) / list.length;
      const rad = (orbitAngle * Math.PI) / 180;
      out[m.id] = { id: m.id, ring: 'orbit', ownerId: owner, orbitAngle, x: slot.x + R.moon * Math.cos(rad), y: slot.y + R.moon * Math.sin(rad) };
    });
  }
  const shared = subs.filter((s) => !out[s.id] && s.lane === 'any');
  shared.forEach((s, i) => {
    const angle = START_ANGLE + 18 + (360 * i) / Math.max(1, shared.length);
    out[s.id] = { id: s.id, ring: 'shared', ...polar(R.shared, angle) };
  });
  for (const sector of sectors) {
    const inLane = subs.filter((s) => !out[s.id] && s.lane === sector.lane);
    const span = sector.a1 - sector.a0;
    inLane.forEach((s, i) => {
      const angle = sector.a0 + (span * (i + 0.5)) / inLane.length;
      out[s.id] = { id: s.id, ring: 'lane', ...polar(R.restricted, angle) };
    });
  }
  return out;
}

function placeWalls(sectors: Sector[]): WallLine[] {
  const walls: WallLine[] = [];
  for (let i = 0; i < sectors.length - 1; i += 1) {
    const a = sectors[i];
    const b = sectors[i + 1];
    if (!WALLED.includes(a.lane) || !WALLED.includes(b.lane)) continue;
    walls.push({ angle: a.a1, between: [a.lane, b.lane], from: polar(R.laneIn - 6, a.a1), to: polar(R.laneOut + 6, a.a1), icon: polar(R.laneOut + 22, a.a1) });
  }
  return walls;
}

export function placeMemory(): MemoryNode[] {
  const nodes: { id: MemoryNode['id']; label: string; angle: number }[] = [
    { id: 'graph', label: 'Project graph', angle: -90 },
    { id: 'case', label: 'Case file', angle: 30 },
    { id: 'lessons', label: 'Lessons', angle: 150 },
  ];
  return nodes.map((n) => ({ ...n, ...polar(R.memory, n.angle) }));
}

export function layoutHarmony(agents: MapAgentIn[], subs: MapSubIn[]): Layout {
  const sectors = layoutSectors(agents);
  const agentSlots = placeAgents(agents, sectors);
  return {
    sectors,
    walls: placeWalls(sectors),
    agents: agentSlots,
    subs: placeSubs(subs, sectors, agentSlots),
    memory: placeMemory(),
  };
}

// ---------------------------------------------------------------- path helpers

/** A ring slice between two radii (for the faint lane sectors). */
export function annulus(r0: number, r1: number, a0: number, a1: number): string {
  const p0 = polar(r1, a0);
  const p1 = polar(r1, a1);
  const p2 = polar(r0, a1);
  const p3 = polar(r0, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${p0.x},${p0.y} A${r1},${r1} 0 ${large} 1 ${p1.x},${p1.y} L${p2.x},${p2.y} A${r0},${r0} 0 ${large} 0 ${p3.x},${p3.y} Z`;
}

/** An arc for curved text; flipped on the lower half so the words never read upside down. */
export function textArc(r: number, a0: number, a1: number): string {
  const mid = (a0 + a1) / 2;
  const norm = ((mid % 360) + 360) % 360;
  const lower = norm > 0 && norm < 180;
  const large = a1 - a0 > 180 ? 1 : 0;
  if (lower) {
    const s = polar(r, a1);
    const e = polar(r, a0);
    return `M${s.x},${s.y} A${r},${r} 0 ${large} 0 ${e.x},${e.y}`;
  }
  const s = polar(r, a0);
  const e = polar(r, a1);
  return `M${s.x},${s.y} A${r},${r} 0 ${large} 1 ${e.x},${e.y}`;
}

/** Point on the segment from a to b, `pad` units in from each end. */
export function trim(a: Pt, b: Pt, padA: number, padB: number): [Pt, Pt] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  return [
    { x: a.x + ux * padA, y: a.y + uy * padA },
    { x: b.x - ux * padB, y: b.y - uy * padB },
  ];
}

export const HUB: Pt = { x: VB.cx, y: VB.cy };
