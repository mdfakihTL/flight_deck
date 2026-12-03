import { describe, expect, it } from 'vitest';
import { clampZoom, MAX_ZOOM, viewFor, zoomAround } from './useMapZoom';

const W = 1000;
const H = 800;
const whole = { k: 1, cx: 500, cy: 400 };

describe('crew map zoom', () => {
  it('shows the whole map at zoom 1, centred in a wider box', () => {
    const { view, fit } = viewFor(W, H, whole, 1500, 800);
    expect(view).toEqual({ x: 0, y: 0, w: 1000, h: 800 });
    expect(fit.scale).toBe(1);
    expect(fit.offsetX).toBe(250);
  });

  it('keeps the point under the pointer still while zooming', () => {
    const box = { w: 1250, h: 1000 };
    const before = viewFor(W, H, whole, box.w, box.h).fit;
    const px = 300;
    const py = 200;
    const mapX = (px - before.offsetX) / before.scale;
    const z2 = zoomAround(W, H, whole, 2, px, py, box.w, box.h);
    const after = viewFor(W, H, z2, box.w, box.h).fit;
    expect(z2.k).toBe(2);
    expect(after.offsetX + mapX * after.scale).toBeCloseTo(px, 5);
  });

  it('never zooms out past the whole map or in past the limit', () => {
    expect(zoomAround(W, H, whole, 0.2, 500, 400, W, H).k).toBe(1);
    expect(zoomAround(W, H, whole, 100, 500, 400, W, H).k).toBe(MAX_ZOOM);
  });

  it('stops panning at the edge of the map', () => {
    const z = clampZoom(W, H, { k: 2, cx: -400, cy: 9999 });
    expect(z.cx).toBe(250);
    expect(z.cy).toBe(600);
    expect(clampZoom(W, H, { k: 1, cx: 10, cy: 10 })).toEqual(whole);
  });
});
