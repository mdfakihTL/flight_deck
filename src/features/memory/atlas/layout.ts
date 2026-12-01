import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force';
import type { KgEdgeType, KgGraph, KgNode, KgNodeType } from '../../../domain/graph/types';

/**
 * Force layout for the Atlas, computed once per graph (synchronously, ~320 ticks) and cached.
 * d3-force seeds its own random source, so the picture is the same on every load.
 */

export interface Point {
  x: number;
  y: number;
}

export interface AtlasLayout {
  pos: Record<string, Point>;
  /** viewBox */
  minX: number;
  minY: number;
  width: number;
  height: number;
}

interface SimNode extends SimulationNodeDatum {
  id: string;
  project: string;
  type: KgNodeType;
  r: number;
}

interface SimLink extends SimulationLinkDatum<SimNode> {
  type: KgEdgeType;
}

const RADIUS: Record<KgNodeType, number> = {
  Project: 17,
  Repo: 14,
  Component: 12,
  Module: 10,
  File: 9,
  Symbol: 11,
  Endpoint: 12,
  Query: 8,
  Table: 13,
  Column: 9,
  Test: 10,
  Feature: 13,
  BusinessRule: 11,
  DocSection: 11,
};

export function radiusOf(type: KgNodeType): number {
  return RADIUS[type];
}

/** Each project gets its own neighbourhood so the picture reads as islands linked by bridges. */
const ANCHOR: Record<string, Point> = {
  crm_portal: { x: -150, y: 10 },
  lms_portal: { x: 330, y: -170 },
  fees_api: { x: 330, y: 150 },
};

function linkDistance(type: KgEdgeType): number {
  if (type === 'CONTAINS' || type === 'DEFINES') return 46;
  if (type === 'CALLS_ENDPOINT' || type === 'DESCRIBES') return 90;
  if (type === 'FK_TO' || type === 'INFERRED_LINK') return 70;
  return 58;
}

const cache = new WeakMap<KgGraph, AtlasLayout>();

export function computeLayout(g: KgGraph): AtlasLayout {
  const hit = cache.get(g);
  if (hit) return hit;
  const nodes: SimNode[] = g.nodes.map((n: KgNode) => ({ id: n.id, project: n.project, type: n.type, r: radiusOf(n.type) }));
  const ids = new Set(nodes.map((n) => n.id));
  const links: SimLink[] = g.edges.filter((e) => ids.has(e.src) && ids.has(e.dst)).map((e) => ({ source: e.src, target: e.dst, type: e.type }));
  const sim = forceSimulation<SimNode>(nodes)
    .force('link', forceLink<SimNode, SimLink>(links).id((d) => d.id).distance((l) => linkDistance(l.type)).strength(0.55))
    .force('charge', forceManyBody<SimNode>().strength(-230).distanceMax(420))
    .force('collide', forceCollide<SimNode>((d) => d.r + 16).iterations(2))
    .force('x', forceX<SimNode>((d) => ANCHOR[d.project]?.x ?? 0).strength(0.07))
    .force('y', forceY<SimNode>((d) => ANCHOR[d.project]?.y ?? 0).strength(0.07))
    .stop();
  for (let i = 0; i < 320; i += 1) sim.tick();

  const pos: Record<string, Point> = {};
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    const x = n.x ?? 0;
    const y = n.y ?? 0;
    pos[n.id] = { x, y };
    minX = Math.min(minX, x - n.r);
    minY = Math.min(minY, y - n.r);
    maxX = Math.max(maxX, x + n.r);
    maxY = Math.max(maxY, y + n.r + 18);
  }
  const pad = 40;
  const layout: AtlasLayout = {
    pos,
    minX: minX - pad,
    minY: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  };
  cache.set(g, layout);
  return layout;
}
