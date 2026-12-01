/** Number and money formatting, Indian style (lakh / crore grouping). */

const inr0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const inr1 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

/** "₹1,17,800" */
export function rupees(n: number): string {
  const sign = n < 0 ? '−' : '';
  return `${sign}₹${inr0.format(Math.round(Math.abs(n)))}`;
}

/** Short money: "₹930", "₹28.3k", "₹13.0 lakh", "₹1.2 crore" */
export function rupeesShort(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (abs >= 1e7) return `${sign}₹${inr1.format(abs / 1e7)} crore`;
  if (abs >= 1e5) return `${sign}₹${inr1.format(abs / 1e5)} lakh`;
  if (abs >= 1e4) return `${sign}₹${inr1.format(abs / 1e3)}k`;
  return `${sign}₹${inr0.format(Math.round(abs))}`;
}

export function num(n: number): string {
  return inr0.format(Math.round(n));
}

/** "1.2M", "340k" */
export function compact(n: number): string {
  if (n >= 1e6) return `${inr1.format(n / 1e6)}M`;
  if (n >= 1e3) return `${inr0.format(n / 1e3)}k`;
  return inr0.format(n);
}

/** 0.873 → "87%" */
export function pct(ratio: number, digits = 0): string {
  return `${(ratio * 100).toFixed(digits)}%`;
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${num(n)} ${n === 1 ? one : many}`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}
