import { useEffect, useState, type RefObject } from 'react';

export interface BoxFit {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

/**
 * How an SVG viewBox (preserveAspectRatio="xMidYMid meet") maps into its box, so HTML overlays
 * (tooltips, labels) can sit exactly on SVG points at any size.
 */
export function useBoxFit(ref: RefObject<HTMLElement>, vbW: number, vbH: number): BoxFit {
  const [fit, setFit] = useState<BoxFit>({ scale: 1, offsetX: 0, offsetY: 0, width: vbW, height: vbH });
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(width / vbW, height / vbH);
      setFit({ scale, offsetX: (width - vbW * scale) / 2, offsetY: (height - vbH * scale) / 2, width, height });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, vbW, vbH]);
  return fit;
}

export function toBox(fit: BoxFit, x: number, y: number): { left: number; top: number } {
  return { left: fit.offsetX + x * fit.scale, top: fit.offsetY + y * fit.scale };
}
