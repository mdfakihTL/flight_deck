/**
 * Small seeded random generator (mulberry32), so the demo behaves the same way every run.
 * Functions return the next seed with the value, keeping the engine pure.
 */

export interface Rand {
  value: number;
  seed: number;
}

export function nextRandom(seed: number): Rand {
  let t = (seed + 0x6d2b79f5) | 0;
  const nextSeed = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, seed: nextSeed };
}

/** Integer in [min, max]. */
export function randInt(seed: number, min: number, max: number): { value: number; seed: number } {
  const r = nextRandom(seed);
  return { value: Math.floor(min + r.value * (max - min + 1)), seed: r.seed };
}

export function pick<T>(seed: number, items: readonly T[]): { value: T; seed: number } {
  const r = randInt(seed, 0, items.length - 1);
  return { value: items[r.value], seed: r.seed };
}

/** Deterministic hash of a string to a 32-bit seed. */
export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
