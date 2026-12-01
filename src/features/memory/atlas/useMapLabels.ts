import { useMemo } from 'react';
import { isHiddenTest } from '../../../domain/graph/queries';
import type { KgEdge, KgNode } from '../../../domain/graph/types';
import { edgeKey } from './highlight';
import { radiusOf, type AtlasLayout } from './layout';
import { ALL_LABELS_ZOOM, type Box, edgeLabelSpots, type EdgeLabelSpot, labelScale, type LabelCandidate, overlaps, placeLabels, textBox } from './mapGeometry';
import { ALWAYS_LABELLED, shortLabel } from './nodeStyle';

/** On-screen sizes in CSS pixels, whatever the zoom or the size of the map box. */
export const NODE_PX = 12;
export const EDGE_PX = 10;
export const BADGE_PX = 9.5;
const HALO_PX = 3.5;

export interface NodeLabel {
  text: string;
  /** Baseline, relative to the node centre. */
  y: number;
  proposed: boolean;
}

export interface EdgeLabel extends EdgeLabelSpot {
  text: string;
}

export interface MapLabels {
  /** Font sizes and halo width in the zoomed layer's units. */
  nodeFont: number;
  edgeFont: number;
  badgeFont: number;
  halo: number;
  nodes: Map<string, NodeLabel>;
  edges: Map<string, EdgeLabel>;
}

/** Trim a segment so it starts and ends at the node outlines (plus room for the arrow head). */
export function trimSegment(a: { x: number; y: number }, b: { x: number; y: number }, ra: number, rb: number) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  return { x1: a.x + ux * (ra + 2), y1: a.y + uy * (ra + 2), x2: b.x - ux * (rb + 5), y2: b.y - uy * (rb + 5) };
}

interface Input {
  nodes: readonly KgNode[];
  edges: readonly KgEdge[];
  byId: ReadonlyMap<string, KgNode>;
  layout: AtlasLayout;
  k: number;
  /** Screen pixels per viewBox unit at zoom 1 (measured from the SVG box). */
  pxPerUnit: number;
  emphNodes: ReadonlySet<string> | null;
  emphEdges: ReadonlySet<string> | null;
  labelledEdges: ReadonlySet<string>;
  forced: ReadonlySet<string>;
  hideHiddenTests: boolean;
}

/** Decide which labels fit at this zoom, and where edge labels go, so nothing is drawn on top of anything else. */
export function useMapLabels({ nodes, edges, byId, layout, k, pxPerUnit, emphNodes, emphEdges, labelledEdges, forced, hideHiddenTests }: Input): MapLabels {
  return useMemo(() => {
    // One CSS pixel in the zoomed layer's units, times the zoom-out shrink.
    const unit = labelScale(k) / Math.max(0.05, pxPerUnit);
    const font = NODE_PX * unit;
    const nodeBoxes: Box[] = [];
    const cands: (LabelCandidate & { label: NodeLabel; rank: number })[] = [];

    for (const n of nodes) {
      const p = layout.pos[n.id];
      if (!p) continue;
      const r = radiusOf(n.type);
      const emph = emphNodes?.has(n.id) ?? false;
      if (!emphNodes || emph) nodeBoxes.push({ x1: p.x - r, y1: p.y - r, x2: p.x + r, y2: p.y + r });
      const want = forced.has(n.id) || (emphNodes ? emph : ALWAYS_LABELLED.has(n.type) || k >= ALL_LABELS_ZOOM);
      if (!want) continue;
      const text = hideHiddenTests && isHiddenTest(n) ? 'Hidden test (QA)' : shortLabel(n);
      const y = r + 3 * unit + font * 0.95;
      const proposed = n.status === 'proposed';
      const line = textBox(p.x, p.y + y, text, font, 'middle', 'alphabetic');
      const box = proposed ? { ...line, y2: line.y2 + font * 1.1 } : line;
      cands.push({ id: n.id, box, force: forced.has(n.id), label: { text, y, proposed }, rank: (emph ? 1000 : 0) + r });
    }
    cands.sort((a, b) => b.rank - a.rank);
    const shown = placeLabels(cands, nodeBoxes);
    const nodeLabels = new Map(cands.filter((c) => shown.has(c.id)).map((c) => [c.id, c.label] as const));
    const taken: Box[] = [...cands.filter((c) => shown.has(c.id)).map((c) => c.box), ...nodeBoxes];

    const edgeLabels = new Map<string, EdgeLabel>();
    const efont = EDGE_PX * unit;
    for (const e of edges) {
      const key = edgeKey(e);
      const dim = emphEdges !== null && !emphEdges.has(key);
      const named = labelledEdges.has(key);
      if (!named && !(e.status === 'inferred' && !dim)) continue;
      const text = `${named ? e.type : ''}${e.confidence !== undefined ? ` ${Math.round(e.confidence * 100)}%` : ''}`.trim();
      const a = layout.pos[e.src];
      const b = layout.pos[e.dst];
      const src = byId.get(e.src);
      const dst = byId.get(e.dst);
      if (!text || !a || !b || !src || !dst) continue;
      const seg = trimSegment(a, b, radiusOf(src.type), radiusOf(dst.type));
      const spot = edgeLabelSpots(seg, 5 * unit).find((s) => {
        const box = textBox(s.x, s.y, text, efont, s.anchor, s.baseline);
        return !taken.some((t) => overlaps(t, box, 1));
      });
      if (!spot) continue;
      taken.push(textBox(spot.x, spot.y, text, efont, spot.anchor, spot.baseline));
      edgeLabels.set(key, { ...spot, text });
    }
    return { nodeFont: font, edgeFont: efont, badgeFont: BADGE_PX * unit, halo: HALO_PX * unit, nodes: nodeLabels, edges: edgeLabels };
  }, [nodes, edges, byId, layout, k, pxPerUnit, emphNodes, emphEdges, labelledEdges, forced, hideHiddenTests]);
}
