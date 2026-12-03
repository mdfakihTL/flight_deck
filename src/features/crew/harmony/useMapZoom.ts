import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import type { BoxFit } from './useBoxFit';

/**
 * Zoom and pan for an SVG drawn in a fixed viewBox, by moving the viewBox itself so text stays sharp.
 * Wheel zooms around the pointer (with Ctrl/⌘ unless `freeWheel`), drag moves the map once zoomed in,
 * + − 0 and the arrow keys work when the map has focus. A drag never counts as a click on a node.
 */

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;
const DRAG_START_PX = 4;
const KEY_PAN_PX = 60;

export interface MapView {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ZoomState {
  k: number;
  cx: number;
  cy: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Pure maths, exported for tests: the visible part of the viewBox and how it maps into a W × H box. */
export function viewFor(vbW: number, vbH: number, z: ZoomState, boxW: number, boxH: number): { view: MapView; fit: BoxFit; base: number; mx: number; my: number } {
  const w = vbW / z.k;
  const h = vbH / z.k;
  const view = { x: z.cx - w / 2, y: z.cy - h / 2, w, h };
  const base = boxW && boxH ? Math.min(boxW / vbW, boxH / vbH) : 1;
  const scale = base * z.k;
  const mx = (boxW - vbW * base) / 2;
  const my = (boxH - vbH * base) / 2;
  return { view, base, mx, my, fit: { scale, offsetX: mx - view.x * scale, offsetY: my - view.y * scale, width: boxW, height: boxH } };
}

/** Keep the view inside the map: at zoom 1 the whole map, centred. */
export function clampZoom(vbW: number, vbH: number, z: ZoomState): ZoomState {
  const k = clamp(z.k, MIN_ZOOM, MAX_ZOOM);
  const hw = vbW / k / 2;
  const hh = vbH / k / 2;
  return { k, cx: clamp(z.cx, hw, vbW - hw), cy: clamp(z.cy, hh, vbH - hh) };
}

/** Zoom by `factor` keeping the map point under (px, py) — box pixels — where it is. */
export function zoomAround(vbW: number, vbH: number, z: ZoomState, factor: number, px: number, py: number, boxW: number, boxH: number): ZoomState {
  const { view, fit, base, mx, my } = viewFor(vbW, vbH, z, boxW, boxH);
  const k2 = clamp(z.k * factor, MIN_ZOOM, MAX_ZOOM);
  const pointX = (px - mx) / fit.scale + view.x;
  const pointY = (py - my) / fit.scale + view.y;
  const s2 = base * k2;
  const x2 = pointX - (px - mx) / s2;
  const y2 = pointY - (py - my) / s2;
  return clampZoom(vbW, vbH, { k: k2, cx: x2 + vbW / k2 / 2, cy: y2 + vbH / k2 / 2 });
}

export interface MapZoom {
  setBox: (el: HTMLDivElement | null) => void;
  view: MapView;
  fit: BoxFit;
  zoom: number;
  dragging: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
  handlers: {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerCancel: (e: PointerEvent<HTMLDivElement>) => void;
    onClickCapture: (e: MouseEvent<HTMLDivElement>) => void;
    onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
  };
}

export function useMapZoom(vbW: number, vbH: number, opts: { freeWheel: boolean }): MapZoom {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [z, setZ] = useState<ZoomState>({ k: 1, cx: vbW / 2, cy: vbH / 2 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean; id: number } | null>(null);
  const swallowClick = useRef(false);

  useEffect(() => {
    if (!box) return undefined;
    const measure = () => setSize({ w: box.clientWidth, h: box.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [box]);

  const { view, fit } = useMemo(() => viewFor(vbW, vbH, z, size.w, size.h), [vbW, vbH, z, size]);

  // Wheel must be a non-passive listener to stop the page from scrolling while zooming.
  useEffect(() => {
    if (!box) return undefined;
    const onWheel = (e: WheelEvent) => {
      if (!opts.freeWheel && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = box.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * 0.0015);
      setZ((cur) => zoomAround(vbW, vbH, cur, factor, e.clientX - r.left, e.clientY - r.top, r.width, r.height));
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, [box, opts.freeWheel, vbW, vbH]);

  const zoomCentre = useCallback(
    (factor: number) => setZ((cur) => zoomAround(vbW, vbH, cur, factor, size.w / 2, size.h / 2, size.w, size.h)),
    [vbW, vbH, size],
  );
  const zoomIn = useCallback(() => zoomCentre(1.4), [zoomCentre]);
  const zoomOut = useCallback(() => zoomCentre(1 / 1.4), [zoomCentre]);
  const reset = useCallback(() => setZ({ k: 1, cx: vbW / 2, cy: vbH / 2 }), [vbW, vbH]);

  const handlers: MapZoom['handlers'] = {
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      drag.current = { x: e.clientX, y: e.clientY, cx: z.cx, cy: z.cy, moved: false, id: e.pointerId };
    },
    onPointerMove: (e) => {
      const d = drag.current;
      if (!d || z.k <= MIN_ZOOM) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < DRAG_START_PX) return;
      if (!d.moved) {
        d.moved = true;
        e.currentTarget.setPointerCapture(d.id);
        setDragging(true);
      }
      setZ((cur) => clampZoom(vbW, vbH, { ...cur, cx: d.cx - dx / fit.scale, cy: d.cy - dy / fit.scale }));
    },
    onPointerUp: (e) => {
      const d = drag.current;
      drag.current = null;
      if (d?.moved) {
        swallowClick.current = true;
        if (e.currentTarget.hasPointerCapture(d.id)) e.currentTarget.releasePointerCapture(d.id);
      }
      setDragging(false);
    },
    onPointerCancel: () => {
      drag.current = null;
      setDragging(false);
    },
    onClickCapture: (e) => {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      e.stopPropagation();
      e.preventDefault();
    },
    onKeyDown: (e) => {
      if (e.target !== e.currentTarget) return;
      const pan = (dx: number, dy: number) => setZ((cur) => clampZoom(vbW, vbH, { ...cur, cx: cur.cx + dx / fit.scale, cy: cur.cy + dy / fit.scale }));
      const keys: Record<string, () => void> = {
        '+': zoomIn,
        '=': zoomIn,
        '-': zoomOut,
        _: zoomOut,
        '0': reset,
        ArrowLeft: () => pan(-KEY_PAN_PX, 0),
        ArrowRight: () => pan(KEY_PAN_PX, 0),
        ArrowUp: () => pan(0, -KEY_PAN_PX),
        ArrowDown: () => pan(0, KEY_PAN_PX),
      };
      const fn = keys[e.key];
      if (!fn) return;
      e.preventDefault();
      fn();
    },
  };

  return { setBox, view, fit, zoom: z.k, dragging, zoomIn, zoomOut, reset, handlers };
}
