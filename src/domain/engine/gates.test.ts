import { describe, expect, it } from 'vitest';
import { personaById } from '../../data/people';
import { buildScenario } from '../../data/scenario';
import type { GateApproval, Persona, RequestItem, StepId } from '../types';
import { checkGate } from './gates';

const P = (id: string): Persona => {
  const p = personaById(id);
  if (!p) throw new Error(`no person ${id}`);
  return p;
};
const state = buildScenario('pilot');
const base = state.requests[0];
const at = (stepId: StepId, over: Partial<RequestItem> = {}): RequestItem => ({ ...base, stepId, stepState: 'waiting', approvals: [], requesterId: 'asha', builderId: 'kabir', ...over });
const signed = (signatureKey: string, id: string): GateApproval => ({ signatureKey, personaId: id, role: P(id).role, at: state.now, choice: 'Approve' });
const key = (r: RequestItem, id: string): string | undefined => checkGate(state, r, P(id)).signature?.key;

/** The same rules as the server's: a screen never offers what the server would refuse. */
describe('who may sign a gate', () => {
  it('picking and accepting belong to the person who asked, whatever their role', () => {
    expect(key(at('h0'), 'asha')).toBe('requester');
    expect(checkGate(state, at('h0'), P('priya'))).toMatchObject({ ok: false, reason: 'Only the person who asked for it can pick or accept it.' });
    expect(key(at('h0', { requesterId: 'rohan' }), 'rohan')).toBe('requester');
    expect(key(at('h5'), 'asha')).toBe('business');
    expect(checkGate(state, at('h5'), P('priya')).ok).toBe(false);
  });

  it('two names on a gate are two people', () => {
    const r = at('h5', { requesterId: 'ishita', approvals: [signed('qa', 'ishita')] });
    expect(checkGate(state, r, P('ishita'))).toMatchObject({ ok: false, reason: expect.stringContaining('Your signature is in already') });
  });

  it('QA asked for it and signed as QA: a product owner says the business yes', () => {
    const r = at('h5', { requesterId: 'ishita' });
    expect(checkGate(state, r, P('rohan')).ok).toBe(false);
    expect(key({ ...r, approvals: [signed('qa', 'ishita')] }, 'rohan')).toBe('business');
    expect(checkGate(state, at('h5', { approvals: [signed('qa', 'ishita')] }), P('rohan')).ok).toBe(false);
  });

  it('nobody approves or certifies what they built', () => {
    expect(checkGate(state, at('h4'), P('kabir'))).toMatchObject({ ok: false, selfBlock: true });
    expect(key(at('h4'), 'aditya')).toBe('reviewer');
    expect(checkGate(state, at('h5', { builderId: 'ishita' }), P('ishita'))).toMatchObject({ ok: false, selfBlock: true });
  });

  it('a release needs the developer and the manager', () => {
    expect([key(at('h6'), 'kabir'), key(at('h6'), 'vikram')]).toEqual(['dev', 'manager']);
    expect(checkGate(state, at('h6', { approvals: [signed('dev', 'kabir')] }), P('farah')).reason).toContain('already in');
    expect(checkGate(state, at('h6'), P('asha')).reason).toContain('don’t sign H6');
  });

  it('nothing is signed while the gate is not open', () => {
    expect(checkGate(state, at('h2', { stepState: 'hold' }), P('rohan')).ok).toBe(false);
    expect(checkGate(state, at('spec', { stepState: 'working' }), P('rohan')).ok).toBe(false);
  });
});
