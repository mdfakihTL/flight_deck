import type { DeptId, Lane, Level } from '../domain/types';

/** Theme-aware colour references. Use these instead of raw hex so Day and Night each get their own steps. */

export function laneVar(lane: Lane | 'any' | 'leadership'): string {
  if (lane === 'any') return 'var(--fc)';
  if (lane === 'leadership') return 'var(--ink-2)';
  return `var(--${lane})`;
}

export function deptVar(dept: DeptId): string {
  return `var(--dept-${dept})`;
}

export function levelVar(level: Level | number): string {
  return `var(--l${Math.max(0, Math.min(4, level))})`;
}

/** Read a resolved CSS variable (for canvas and SVG gradients that can't use var()). */
export function cssVar(name: string): string {
  if (typeof window === 'undefined') return '#888888';
  const v = getComputedStyle(document.documentElement).getPropertyValue(name.startsWith('--') ? name : `--${name}`).trim();
  return v || '#888888';
}

/** Mix a CSS colour with transparency (works with var()). */
export function alpha(color: string, pct: number): string {
  return `color-mix(in srgb, ${color} ${pct}%, transparent)`;
}
