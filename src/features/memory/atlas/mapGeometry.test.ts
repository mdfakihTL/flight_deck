import { describe, expect, it } from 'vitest';
import { clampZoom, edgeLabelSpots, labelScale, MAX_ZOOM, MIN_ZOOM, overlaps, placeLabels, textBox, wheelFactor, zoomAt } from './mapGeometry';

describe('zoom', () => {
  it('keeps the point under the cursor in place', () => {
    const v = { k: 1, x: 10, y: -20 };
    const p = { x: 200, y: 120 };
    const next = zoomAt(v, 1.5, p);
    // The graph point under p before and after must be the same.
    const before = { x: (p.x - v.x) / v.k, y: (p.y - v.y) / v.k };
    const after = { x: (p.x - next.x) / next.k, y: (p.y - next.y) / next.k };
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('stays within the zoom limits', () => {
    expect(clampZoom(100)).toBe(MAX_ZOOM);
    expect(clampZoom(0.01)).toBe(MIN_ZOOM);
    expect(zoomAt({ k: MAX_ZOOM, x: 0, y: 0 }, 2, { x: 0, y: 0 }).k).toBe(MAX_ZOOM);
  });

  it('turns wheel movement into a gentle zoom factor', () => {
    expect(wheelFactor(-100, 0)).toBeGreaterThan(1);
    expect(wheelFactor(100, 0)).toBeLessThan(1);
    expect(wheelFactor(-3, 1)).toBeCloseTo(wheelFactor(-48, 0));
    expect(wheelFactor(-100000, 0)).toBeLessThanOrEqual(2);
    expect(wheelFactor(100000, 0)).toBeGreaterThanOrEqual(0.5);
  });
});

describe('labels', () => {
  it('keep their on-screen size when zooming in and shrink a little when zooming out', () => {
    expect(labelScale(1) * 1).toBeCloseTo(1);
    expect(labelScale(3) * 3).toBeCloseTo(1);
    expect(labelScale(0.5) * 0.5).toBeCloseTo(0.75);
  });

  it('measure a text box around its anchor', () => {
    const b = textBox(100, 50, 'abcd', 10, 'middle', 'alphabetic');
    expect(b.x1).toBeLessThan(100);
    expect(b.x2).toBeGreaterThan(100);
    expect(b.y2).toBeGreaterThan(b.y1);
    const s = textBox(100, 50, 'abcd', 10, 'start', 'middle');
    expect(s.x1).toBe(100);
  });

  it('drop a label that would cover another, but keep forced ones', () => {
    const a = { id: 'a', box: { x1: 0, y1: 0, x2: 50, y2: 10 }, force: false };
    const b = { id: 'b', box: { x1: 20, y1: 2, x2: 70, y2: 12 }, force: false };
    const c = { id: 'c', box: { x1: 100, y1: 0, x2: 150, y2: 10 }, force: false };
    expect(placeLabels([a, b, c])).toEqual(new Set(['a', 'c']));
    expect(placeLabels([a, { ...b, force: true }, c])).toEqual(new Set(['b', 'c']));
  });

  it('drop a label that would cover a node', () => {
    const label = { id: 'a', box: { x1: 0, y1: 0, x2: 50, y2: 10 }, force: false };
    expect(placeLabels([label], [{ x1: 40, y1: 5, x2: 60, y2: 25 }])).toEqual(new Set());
  });

  it('treats touching boxes as apart only when there is a gap', () => {
    expect(overlaps({ x1: 0, y1: 0, x2: 10, y2: 10 }, { x1: 10.5, y1: 0, x2: 20, y2: 10 }, 0)).toBe(false);
    expect(overlaps({ x1: 0, y1: 0, x2: 10, y2: 10 }, { x1: 10.5, y1: 0, x2: 20, y2: 10 }, 1)).toBe(true);
  });
});

describe('edge labels', () => {
  it('sit beside a vertical edge, not on top of it', () => {
    const [first, second] = edgeLabelSpots({ x1: 0, y1: 0, x2: 0, y2: 60 }, 6);
    expect(first.anchor).toBe('start');
    expect(first.x).toBeGreaterThan(0);
    expect(second.anchor).toBe('end');
    expect(second.x).toBeLessThan(0);
  });

  it('sit above a horizontal edge first', () => {
    const [first, second] = edgeLabelSpots({ x1: 0, y1: 0, x2: 80, y2: 0 }, 6);
    expect(first.anchor).toBe('middle');
    expect(first.y).toBeLessThan(0);
    expect(second.y).toBeGreaterThan(0);
  });
});
