import { describe, expect, it } from 'vitest';
import { LIVE_RUN, RATE_CARD, VALUE, valueToTle } from './scoreData';

describe('value columns', () => {
  it('net is value minus cost in every column', () => {
    for (const c of VALUE) expect(c.net).toBe(c.value - c.cost);
  });

  it('value is hours back at the rate card’s hourly rate', () => {
    // hoursBack is rounded for display (Phase 2: 1,386.7 → 1,387), so allow under one hour's pay.
    for (const c of VALUE) expect(Math.abs(c.value - c.hoursBack * RATE_CARD.rupeesPerHour)).toBeLessThan(RATE_CARD.rupeesPerHour);
  });

  it('counts only the pilot; the rest is upside until validated', () => {
    expect(VALUE.filter((c) => c.counted).map((c) => c.id)).toEqual(['pilot']);
  });

  it('pilot cost is 38 requests × ₹400 plus ₹15,000 of AWS', () => {
    const pilot = VALUE.find((c) => c.id === 'pilot')!;
    expect(pilot.cost).toBe(38 * 400 + 15_000);
  });
});

describe('value to TLE, Finance’s formula', () => {
  it('live run is 15 requests × 8 h × ₹450, less AI and half a month of AWS', () => {
    expect(LIVE_RUN.value).toBe(54_000);
    expect(LIVE_RUN.cost).toBe(13_500);
  });

  it('counts the live run plus 3 years at pilot volume', () => {
    const v = valueToTle();
    expect(v.years).toBe(3);
    expect(v.perYear).toEqual({ value: 1_641_600, cost: 362_400, net: 1_279_200 });
    expect(v.value).toBe(4_978_800);
    expect(v.cost).toBe(1_100_700);
    expect(v.net).toBe(3_878_100);
    expect(v.roi).toBeCloseTo(4.52, 2);
  });

  it('never counts more than 3 years, nor fewer than 0', () => {
    expect(valueToTle(5).years).toBe(3);
    expect(valueToTle(-1).years).toBe(0);
    expect(valueToTle(0).net).toBe(LIVE_RUN.value - LIVE_RUN.cost);
  });
});
