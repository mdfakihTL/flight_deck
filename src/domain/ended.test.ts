import { describe, expect, it } from 'vitest';
import { endedEarly, endedWhere } from './ended';

const at = 1_798_092_766_000;
const over = (o: object) => ({ status: 'not_taken' as const, outcome: 'Stopped', stepId: 'test' as const, stepStartedAt: at, ...o });

describe('a request that ended before it went live', () => {
  it('says what happened, where and when', () => {
    expect(endedEarly(over({}))).toMatchObject({ word: 'Stopped', index: 10, at, step: { id: 'test' } });
    expect(endedWhere(over({}))).toBe('Stopped at step 11 of 15');
    expect(endedEarly(over({ outcome: 'Closed with a reason', stepId: 'h1' }))).toMatchObject({ word: 'Not taken up', index: 3 });
    expect(endedEarly(over({ status: 'closed', outcome: 'Merged with REQ-1002', stepId: 'h1' }))).toMatchObject({ word: 'Closed', index: 3 });
  });

  it('leaves the place out when only the last step is known: it never got that far', () => {
    const r = over({ status: 'closed', outcome: 'Merged with REQ-1002', stepId: 'close' });
    expect(endedEarly(r)).toMatchObject({ word: 'Closed', step: null, index: -1, at });
    expect(endedWhere(r)).toBe('Closed');
  });

  it('is not one that is open, and not one that was released', () => {
    expect(endedEarly(over({ status: 'in_dev', outcome: undefined }))).toBeNull();
    expect(endedEarly(over({ status: 'closed', outcome: 'Released and closed', stepId: 'close' }))).toBeNull();
    expect(endedEarly(over({ status: 'closed', outcome: undefined, stepId: 'close' }))).toBeNull();
  });
});
