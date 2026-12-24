import { describe, expect, it } from 'vitest';
import { SCREENS } from '../../domain/screens';
import { guideForPath } from './screenGuide';

describe('Simple view page guides', () => {
  it('has a plain guide for every screen', () => {
    for (const s of SCREENS) expect(guideForPath(s.path), s.path).toBeDefined();
  });

  it('gives detail pages their own guide', () => {
    expect(guideForPath('/requests/r-1042')?.path).toBe('/requests/:id');
    expect(guideForPath('/requests/new')?.path).toBe('/requests/new');
    expect(guideForPath('/crew/agents/intake')?.path).toBe('/crew/agents/:id');
    expect(guideForPath('/crew/subagents')?.path).toBe('/crew');
  });

  it('keeps every guide short: one line and at most three steps', () => {
    for (const s of SCREENS) {
      const g = guideForPath(s.path)!;
      expect(g.steps.length).toBeLessThanOrEqual(3);
      expect(g.what.length).toBeLessThan(110);
    }
  });
});
