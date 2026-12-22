import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { isUnset, usedRatio } from '../domain/budget';
import { HealthBadge } from './budgets/HealthBadge';
import { isRated, measuredPct } from './crew/crewHelpers';
import { restoreDemoData, setDemoDataForImports } from '../test/demoData';
import { MEASURES, unmeasured } from './scoreboard/scoreData';

describe('nothing measured yet is not shown as zero or failed', () => {
  it('a budget that was never set reads "Not set", not "Used up"', () => {
    const never = { monthly: 0, spentMTD: 0 };
    expect(isUnset(never)).toBe(true);
    expect(isUnset({ monthly: 0, spentMTD: 5 })).toBe(false);
    expect(isUnset({ monthly: 100, spentMTD: 0 })).toBe(false);
    // The spending rule itself is unchanged: no budget still means agents may not spend.
    expect(usedRatio(never)).toBe(1);
    render(<HealthBadge ratio={usedRatio(never)} unset={isUnset(never)} />);
    expect(screen.getByText('Not set')).toBeInTheDocument();
  });

  it('an agent with no jobs shows a dash, not 0%', () => {
    expect(measuredPct({ jobsDone: 0, readbackMatch: 0, firstPass: 0 }, 'readbackMatch')).toBe('–');
    expect(measuredPct({ jobsDone: 4, readbackMatch: 0.75, firstPass: 0.5 }, 'firstPass')).toBe('50%');
    const none = { jobsDone: 0, readbackMatch: 0, firstPass: 0 };
    expect(isRated({ trust: 0, stats: { ...none } } as never)).toBe(false);
    expect(isRated({ trust: 62, stats: { ...none } } as never)).toBe(true);
  });

  it('scoreboard keeps the baseline and target but claims no "now"', () => {
    for (const m of MEASURES) {
      const u = unmeasured(m);
      expect([u.before, u.target]).toEqual([m.before, m.target]);
      expect(u.now({} as never)).toBe('Not measured yet');
      expect(u.progress({} as never)).toBe(0);
      expect(u.source).not.toMatch(/demo/i);
    }
  });
});

describe('the "kept in this browser only" note', () => {
  afterEach(restoreDemoData);

  it.each([
    [false, 1],
    [true, 0],
  ])('demo data %s: shown %i time(s)', async (on, count) => {
    setDemoDataForImports(on);
    const { LocalOnlyNote } = await import('../components/LocalOnlyNote');
    render(<LocalOnlyNote>Only here.</LocalOnlyNote>);
    expect(screen.queryAllByRole('note')).toHaveLength(count);
  });
});
