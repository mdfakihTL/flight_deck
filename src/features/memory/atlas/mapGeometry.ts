/**
 * Geometry for the project-graph map: zooming around the cursor, labels that keep their
 * on-screen size, edge labels beside their line, and a pass that drops overlapping labels.
 * All units are the SVG's viewBox units unless a name says otherwise.
 */

export interface Point {
  x: number;
  y: number;
}

export interface View {
  k: number;
  x: number;
  y: number;
}

export interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export const MIN_ZOOM = 0.6;
export const MAX_ZOOM = 4;
/** From this zoom on, every visible node shows its name (if it fits). */
export const ALL_LABELS_ZOOM = 1.6;

export function clampZoom(k: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));
}

/** Zoom by a factor while the graph point under `p` stays under `p`. */
export function zoomAt(v: View, factor: number, p: Point): View {
  const k = clampZoom(v.k * factor);
  const s = k / v.k;
  return { k, x: p.x - (p.x - v.x) * s, y: p.y - (p.y - v.y) * s };
}

/** A wheel or trackpad-pinch step as a zoom factor. deltaMode: 0 pixels, 1 lines, 2 pages. */
export function wheelFactor(deltaY: number, deltaMode: number): number {
  const px = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  return Math.min(2, Math.max(0.5, Math.exp(-px * 0.0018)));
}

/**
 * Multiply font sizes by this inside the zoomed layer. Zooming in keeps labels at their normal
 * on-screen size (so nodes spread apart and labels stop colliding); zooming out shrinks them to 75%.
 */
export function labelScale(k: number): number {
  return Math.min(1, Math.max(0.75, k)) / k;
}

const CHAR_WIDTH = 0.58;

/** Approximate box of a one-line label. */
export function textBox(x: number, y: number, text: string, fontSize: number, anchor: 'start' | 'middle' | 'end', baseline: 'alphabetic' | 'middle'): Box {
  const w = text.length * fontSize * CHAR_WIDTH;
  const x1 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  const top = baseline === 'middle' ? y - fontSize * 0.55 : y - fontSize * 0.8;
  return { x1, y1: top, x2: x1 + w, y2: top + fontSize * 1.1 };
}

export function overlaps(a: Box, b: Box, gap = 1): boolean {
  return a.x1 < b.x2 + gap && b.x1 < a.x2 + gap && a.y1 < b.y2 + gap && b.y1 < a.y2 + gap;
}

export interface LabelCandidate {
  id: string;
  box: Box;
  /** Always shown (selected, hovered or focused): placed first, never dropped. */
  force: boolean;
}

/** Greedy placement in the given order (forced labels first). Returns the ids that fit. */
export function placeLabels(candidates: readonly LabelCandidate[], obstacles: readonly Box[] = [], gap = 1.5): Set<string> {
  const placed: Box[] = [];
  const shown = new Set<string>();
  const ordered = [...candidates.filter((c) => c.force), ...candidates.filter((c) => !c.force)];
  for (const c of ordered) {
    if (!c.force && (placed.some((b) => overlaps(b, c.box, gap)) || obstacles.some((o) => overlaps(o, c.box, 0)))) continue;
    placed.push(c.box);
    shown.add(c.id);
  }
  return shown;
}

export interface EdgeLabelSpot {
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  baseline: 'alphabetic' | 'middle';
}

/**
 * Two places for an edge label: beside the midpoint on either side of the line. Steep edges put
 * the label to the right, then left; flat edges above, then below. Never on top of the line.
 */
export function edgeLabelSpots(seg: { x1: number; y1: number; x2: number; y2: number }, gap: number): [EdgeLabelSpot, EdgeLabelSpot] {
  const mx = (seg.x1 + seg.x2) / 2;
  const my = (seg.y1 + seg.y2) / 2;
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const steep = Math.abs(dy) > Math.abs(dx);
  if (steep) {
    return [
      { x: mx + gap, y: my, anchor: 'start', baseline: 'middle' },
      { x: mx - gap, y: my, anchor: 'end', baseline: 'middle' },
    ];
  }
  return [
    { x: mx, y: my - gap, anchor: 'middle', baseline: 'alphabetic' },
    { x: mx, y: my + gap * 2.2, anchor: 'middle', baseline: 'alphabetic' },
  ];
}
