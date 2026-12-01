import { describe, expect, it } from 'vitest';
import { COMMANDS, commandById } from '../data/commands';
import { batchFactors, costScore, escalate, scoreCatalogCommand, scoreCommand } from './levels';
import type { Factors } from './types';

const f = (where: number, undo: number, data: number, reach: number, cost: number): Factors => ({ where, undo, data, reach, cost }) as Factors;

describe('approval levels by command impact', () => {
  it('scores the jury’s three worked examples', () => {
    expect(scoreCommand(f(2, 1, 1, 1, 0)).level).toBe(2); // index on fees table in UAT
    expect(scoreCommand(f(3, 1, 1, 2, 0)).level).toBe(3); // roll production back
    expect(scoreCommand(f(3, 3, 2, 2, 0)).level).toBe(4); // drop student_phone in production
  });

  it('is L0 when every factor is 0', () => {
    const r = scoreCommand(f(0, 0, 0, 0, 0));
    expect(r.level).toBe(0);
    expect(r.approvers).toEqual([]);
  });

  it('L1 needs a switch; without it the agent asks the lead', () => {
    expect(scoreCommand(f(1, 0, 0, 1, 0), { switchable: true, switchedOn: false }).level).toBe(2);
    expect(scoreCommand(f(1, 0, 0, 1, 0), { switchable: true, switchedOn: true }).level).toBe(1);
  });

  it('a switched-on rollback drops from L3 to L1, but never touches L4', () => {
    const rollback = commandById('prod_rollback')!;
    expect(scoreCatalogCommand(rollback, false).level).toBe(3);
    expect(scoreCatalogCommand(rollback, true).level).toBe(1);
    expect(scoreCommand(f(3, 3, 0, 0, 0), { switchable: true, switchedOn: true }).level).toBe(4);
  });

  it('personal data and spend over ₹10,000 always need at least L3', () => {
    expect(scoreCommand(f(0, 0, 2, 0, 0)).level).toBe(3);
    expect(scoreCommand(f(0, 0, 0, 0, 2)).level).toBe(3);
  });

  it('owner list and unknown commands', () => {
    expect(scoreCommand(f(1, 1, 1, 1, 0), { ownerList: true }).level).toBe(4);
    expect(scoreCommand(f(0, 0, 0, 0, 0), { unknown: true }).level).toBe(3);
  });

  it('L4 needs Head of Tech and Cloud, plus Security when personal data is involved', () => {
    expect(scoreCommand(f(3, 3, 1, 0, 0)).approvers).toEqual([['head_of_tech'], ['cloud']]);
    expect(scoreCommand(f(3, 3, 2, 0, 0)).approvers).toEqual([['head_of_tech'], ['cloud'], ['security']]);
  });

  it('floors from the catalogue apply (merge to dev is L2)', () => {
    expect(scoreCatalogCommand(commandById('merge_to_dev')!).level).toBe(2);
  });

  it('every catalogue command scores to a valid level', () => {
    for (const c of COMMANDS) {
      const r = scoreCatalogCommand(c);
      expect(r.level).toBeGreaterThanOrEqual(0);
      expect(r.level).toBeLessThanOrEqual(4);
      expect(r.reasons.length).toBeGreaterThan(0);
    }
  });

  it('scores a batch as a whole so agents can’t split a big action', () => {
    const small = f(1, 1, 0, 1, 0);
    const merged = batchFactors([small, f(2, 0, 0, 0, 0), small], [4000, 4000, 4000]);
    expect(merged.where).toBe(2);
    expect(merged.cost).toBe(2);
    expect(scoreCommand(merged).level).toBe(3);
  });

  it('cost score and escalation', () => {
    expect(costScore(999)).toBe(0);
    expect(costScore(5000)).toBe(1);
    expect(costScore(10001)).toBe(2);
    expect(escalate(2)).toBe(3);
    expect(escalate(4)).toBe(4);
  });
});
