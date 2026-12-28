import { describe, expect, it } from 'vitest';
import { personaById } from '../../../data/people';
import { buildScenario } from '../../../data/scenario';
import { STEPS } from '../../../domain/pipeline';
import type { RequestItem, Role } from '../../../domain/types';
import { noteFor, OPTION_PLAIN } from './gateNotes';
import { mayAnswer } from './mayAnswer';

describe('the words a decision needs', () => {
  it('a no needs a few words on the real floor, a yes never does', () => {
    for (const s of STEPS.filter((x) => x.options && x.id !== 'h0' && x.id !== 'h3')) {
      const [go, ...others] = s.options!;
      expect(noteFor(s.id, go, true)?.needed, go).toBe(false);
      for (const o of others.filter((x) => x !== 'Not yet')) {
        const ask = noteFor(s.id, o, true);
        expect([ask?.needed, ask?.ok('no'), (ask?.missing.length ?? 0) > 5], o).toEqual([true, false, true]);
        expect(noteFor(s.id, o, false)?.needed, o).toBe(false);
      }
    }
  });

  it('a merge over serious findings needs a sentence, sending it back does not change', () => {
    const ask = noteFor('h4', 'Approve and merge', true, 2);
    expect([ask?.needed, ask?.ok(''), ask?.ok('Good'), ask?.ok('A trial with made-up data')]).toEqual([true, false, false, true]);
    expect(noteFor('h4', 'Request changes', true, 2)?.label).toBe('What should change?');
    expect(noteFor('h4', 'Approve and merge', false, 2)?.needed).toBe(false);
    expect(noteFor('h5', 'Accept', true, 2)?.needed).toBe(false);
  });

  it('merging needs the number of the other request', () => {
    const ask = noteFor('h1', 'Merge with existing', true);
    expect([ask?.ok('the other one'), ask?.ok('REQ-1001'), ask?.ok('same as req-12, I think')]).toEqual([false, true, true]);
  });

  it('says what every choice does', () => {
    for (const s of STEPS.filter((x) => x.options && x.id !== 'h0')) for (const o of s.options!) expect(OPTION_PLAIN[o], o).toBeTruthy();
  });
});

describe('who answers an agent', () => {
  const base = buildScenario('pilot').requests[0];
  const asked = (toRole: Role, over: Partial<RequestItem> = {}): RequestItem => ({ ...base, requesterId: 'asha', stepId: 'spec', stepState: 'question', question: { fromAgentId: 'specs', toRole, text: 'Which?', askedAt: 1 }, ...over });
  const who = (r: RequestItem) => ['asha', 'priya', 'rohan', 'kabir', 'farah', 'sam'].filter((id) => mayAnswer(r, personaById(id)!));

  it('the role it was sent to, and the asker while the write-up is made', () => {
    expect(who(asked('requester'))).toEqual(['asha']);
    expect(who(asked('product_owner'))).toEqual(['rohan']);
    expect(who(asked('product_owner', { stepId: 'research' }))).toEqual(['asha', 'rohan']);
    expect(who(asked('developer'))).toEqual(['kabir', 'farah']);
    expect(who({ ...base, question: undefined })).toEqual([]);
  });
});
