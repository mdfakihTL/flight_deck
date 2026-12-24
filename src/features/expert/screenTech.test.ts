import { describe, expect, it } from 'vitest';
import { SCREENS } from '../../domain/screens';
import { SCREEN_TECH, techForPath } from './screenTech';

describe('Expert view: under the hood', () => {
  it('has a panel for every screen in the menu', () => {
    for (const s of SCREENS) expect(techForPath(s.path)?.path, s.id).toBe(s.path);
  });

  it('uses the most specific panel for sub-pages', () => {
    expect(techForPath('/requests/new')?.path).toBe('/requests/new');
    expect(techForPath('/requests/r-1042')?.path).toBe('/requests');
    expect(techForPath('/crew/subagents')?.path).toBe('/crew/subagents');
    expect(techForPath('/crew/agents/intake')?.path).toBe('/crew');
  });

  it('has no panel for the story page', () => {
    expect(techForPath('/welcome')).toBeUndefined();
  });

  it('fills every row of every panel', () => {
    for (const t of SCREEN_TECH) {
      for (const v of [t.runsOn, t.data, t.messages, t.rules]) expect(v.trim().length, t.path).toBeGreaterThan(20);
    }
  });
});
