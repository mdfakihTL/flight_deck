import { callersOf, contextPack, incoming, nodeById, outgoing, testsFor, whoWrites } from '../../../domain/graph/queries';
import type { KgEdge, KgGraph, KgNode } from '../../../domain/graph/types';
import type { Lane } from '../../../domain/types';

/**
 * Pure helpers that turn a gateway question into (a) the nodes and edges to light up in the
 * Atlas and (b) a plain-words answer. The words are what an agent's readback would quote.
 */

export function edgeKey(e: Pick<KgEdge, 'src' | 'type' | 'dst'>): string {
  return `${e.src}|${e.type}|${e.dst}`;
}

export interface Highlight {
  nodes: Set<string>;
  edges: Set<string>;
  /** Edges drawn as a warning (the blast radius). */
  risk: Set<string>;
  /** Node to centre the eye on. */
  focus?: string;
}

export const EMPTY_HIGHLIGHT: Highlight = { nodes: new Set(), edges: new Set(), risk: new Set() };

function add(h: Highlight, edges: KgEdge[], risk = false): Highlight {
  const nodes = new Set(h.nodes);
  const keys = new Set(h.edges);
  const riskKeys = new Set(h.risk);
  for (const e of edges) {
    nodes.add(e.src);
    nodes.add(e.dst);
    keys.add(edgeKey(e));
    if (risk) riskKeys.add(edgeKey(e));
  }
  return { ...h, nodes, edges: keys, risk: riskKeys };
}

function nameOf(g: KgGraph, id: string): string {
  return nodeById(g, id)?.name ?? id;
}

function fileOf(g: KgGraph, symbolId: string): string {
  const def = incoming(g, symbolId, 'DEFINES')[0];
  return def ? nameOf(g, def.src) : '';
}

export interface WhoWritesAnswer {
  highlight: Highlight;
  writers: { name: string; file: string }[];
  column: string;
}

/** Column ← WRITES ← Query ← RUNS ← Symbol. Writers other than `knownSymbol` are the blast radius. */
export function askWhoWrites(g: KgGraph, columnId: string, knownSymbol?: string): WhoWritesAnswer {
  let h: Highlight = { ...EMPTY_HIGHLIGHT, nodes: new Set([columnId]), focus: columnId };
  const writes = incoming(g, columnId, 'WRITES');
  for (const w of writes) {
    const runs = incoming(g, w.src, 'RUNS');
    const isRisk = runs.some((r) => r.src !== knownSymbol);
    h = add(h, [w, ...runs], isRisk && Boolean(knownSymbol));
  }
  const writers = whoWrites(g, columnId).map((s) => ({ name: s.name, file: fileOf(g, s.id) }));
  return { highlight: h, writers, column: nameOf(g, columnId) };
}

export interface TestsAnswer {
  highlight: Highlight;
  visible: KgNode[];
  hiddenCount: number;
}

export function askTestsFor(g: KgGraph, symbolId: string, lane: Lane | 'leadership'): TestsAnswer {
  const { visible, hiddenCount } = testsFor(g, symbolId, lane);
  const ids = new Set(visible.map((n) => n.id));
  const edges = outgoing(g, symbolId, 'TESTED_BY').filter((e) => ids.has(e.dst));
  return { highlight: add({ ...EMPTY_HIGHLIGHT, nodes: new Set([symbolId]), focus: symbolId }, edges), visible, hiddenCount };
}

export interface ChainAnswer {
  highlight: Highlight;
  chain: string[];
  tables: string[];
}

/** The handler and call chain behind a route, plus the columns its queries touch. */
export function askEndpointImpl(g: KgGraph, endpointId: string): ChainAnswer {
  let h: Highlight = { ...EMPTY_HIGHLIGHT, nodes: new Set([endpointId]), focus: endpointId };
  const handled = outgoing(g, endpointId, 'HANDLED_BY');
  h = add(h, handled);
  const chain = [nameOf(g, endpointId)];
  let frontier = handled.map((e) => e.dst);
  const seen = new Set<string>(frontier);
  frontier.forEach((id) => chain.push(nameOf(g, id)));
  for (let depth = 0; depth < 3 && frontier.length; depth += 1) {
    const calls = frontier.flatMap((id) => outgoing(g, id, 'CALLS'));
    h = add(h, calls);
    const next = calls.map((e) => e.dst).filter((id) => !seen.has(id));
    next.forEach((id) => {
      seen.add(id);
      chain.push(nameOf(g, id));
    });
    frontier = next;
  }
  const runs = Array.from(seen).flatMap((id) => outgoing(g, id, 'RUNS'));
  const touches = runs.flatMap((r) => [...outgoing(g, r.dst, 'WRITES'), ...outgoing(g, r.dst, 'READS')]);
  h = add(h, [...runs, ...touches]);
  const tables = Array.from(new Set(touches.map((e) => nameOf(g, e.dst).split('.')[0])));
  return { highlight: h, chain, tables };
}

export interface TableAnswer {
  highlight: Highlight;
  columns: KgNode[];
}

export function askTable(g: KgGraph, tableId: string): TableAnswer {
  const contains = outgoing(g, tableId, 'CONTAINS');
  const fks = contains.flatMap((c) => [...outgoing(g, c.dst, 'FK_TO'), ...outgoing(g, c.dst, 'INFERRED_LINK')]);
  const columns = contains.map((e) => nodeById(g, e.dst)).filter((n): n is KgNode => Boolean(n));
  return { highlight: add({ ...EMPTY_HIGHLIGHT, nodes: new Set([tableId]), focus: tableId }, [...contains, ...fks]), columns };
}

export function askCallers(g: KgGraph, symbolId: string): { highlight: Highlight; callers: KgNode[] } {
  const edges = incoming(g, symbolId, 'CALLS');
  return { highlight: add({ ...EMPTY_HIGHLIGHT, nodes: new Set([symbolId]), focus: symbolId }, edges), callers: callersOf(g, symbolId) };
}

/** A finished feature to copy: symbols in the same (proposed) feature, outside the asking symbol. */
export function askSimilar(g: KgGraph, symbolId: string): { highlight: Highlight; similar: { name: string; file: string }[]; feature?: KgNode } {
  const part = outgoing(g, symbolId, 'PART_OF_FEATURE');
  const featureId = part[0]?.dst;
  if (!featureId) return { highlight: EMPTY_HIGHLIGHT, similar: [] };
  const members = incoming(g, featureId, 'PART_OF_FEATURE').filter((e) => e.src !== symbolId);
  return {
    highlight: add({ ...EMPTY_HIGHLIGHT, nodes: new Set([symbolId]), focus: featureId }, [...part, ...members]),
    similar: members.map((e) => ({ name: nameOf(g, e.src), file: fileOf(g, e.src) })),
    feature: nodeById(g, featureId),
  };
}

/** Light up everything the context pack names. */
export function packHighlight(g: KgGraph, endpointId: string): Highlight {
  let h = askEndpointImpl(g, endpointId).highlight;
  const pack = contextPack(g, endpointId, 'build');
  for (const w of pack.alsoWrites) {
    const col = g.nodes.find((n) => n.type === 'Column' && n.name === w.column);
    if (!col) continue;
    const writers = askWhoWrites(g, col.id).highlight;
    const known = h.edges;
    const extra = g.edges.filter((e) => writers.edges.has(edgeKey(e)) && !known.has(edgeKey(e)));
    h = add(h, extra, true);
  }
  return h;
}

/** Neighbours of a node (for hover emphasis). */
export function neighbours(g: KgGraph, id: string): Highlight {
  const edges = g.edges.filter((e) => e.src === id || e.dst === id);
  return add({ ...EMPTY_HIGHLIGHT, nodes: new Set([id]) }, edges);
}
