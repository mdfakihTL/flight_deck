import { describe, expect, it } from 'vitest';
import { plainText } from './plain';

describe('plainText', () => {
  it('drops gate and level codes people outside the team would not know', () => {
    expect(plainText('H5 · Accept in UAT')).toBe('Accept in UAT');
    expect(plainText('H0: Requester')).toBe('Waiting for Requester');
    expect(plainText('Asks for a change, picks what to take up (H0) and accepts it in UAT (H5).')).toBe('Asks for a change, picks what to take up and accepts it in UAT.');
    expect(plainText('Says yes to production releases and rollbacks (L3, H6).')).toBe('Says yes to production releases and rollbacks.');
  });

  it('says who an escalation now waits for', () => {
    expect(plainText('Escalated to L4')).toBe('Moved up: ask the owner');
  });

  it('cleans panel labels', () => {
    expect(plainText('L4 · owner keys')).toBe('owner keys');
    expect(plainText('H6 · L3')).toBe('');
  });

  it('leaves ordinary words alone', () => {
    expect(plainText('Fee reminder 7 days before the due date')).toBe('Fee reminder 7 days before the due date');
    expect(plainText('TDRF-1042 · Spec draft')).toBe('TDRF-1042 · Spec draft');
  });
  it('says what happened at a gate without its code', () => {
    expect(plainText('H1 passed')).toBe('Passed');
    expect(plainText('H1 is passed. Next: write the specs and mockup.')).toBe('Passed. Next: write the specs and mockup.');
    expect(plainText('Your signature is in. H2 still needs Tech lead.')).toBe('Your signature is in. It still needs Tech lead.');
    expect(plainText('Gate H2 is open: waiting for Product owner + Tech lead.')).toBe('Waiting for Product owner + Tech lead.');
  });
});
