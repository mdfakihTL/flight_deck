import { describe, expect, it } from 'vitest';
import { CARD_TEMPLATE, agentToCard, parseAgentCard, parseAgentCardText } from './agentCard';
import { answerQuestion, classify, makeCandidates, redactPII, splitNeeds, tagNeed, titleFrom } from './engine/capture';
import { completedBy, missionMatches, MISSIONS, missionsFor, pilotRank, xpOf } from './missions';
import { SEED_AGENTS } from '../data/agents';
import { SEED_SUBAGENTS } from '../data/subagents';
import { COMMANDS } from '../data/commands';
import templateFile from '../../agent-cards/template.json';

describe('PII Shield (control E1)', () => {
  it('removes phone, Aadhaar, PAN, outside emails and roll numbers', () => {
    const { text, hits } = redactPII('Call Rahul on 98765 43210 or +91-9123456789, Aadhaar 1234 5678 9012, PAN ABCDE1234F, rahul@gmail.com, roll no: AB123456');
    expect(hits.map((h) => h.kind).sort()).toEqual(['aadhaar', 'email', 'pan', 'phone', 'phone', 'roll']);
    expect(text).not.toMatch(/98765|9123456789|1234 5678|ABCDE1234F|gmail|AB123456/);
  });

  it('keeps employee emails', () => {
    expect(redactPII('cc asha.menon@teamleaseedtech.com').hits).toHaveLength(0);
  });
});

describe('Intake sorting', () => {
  it('classifies changes, bugs and questions', () => {
    expect(classify('The fee page is broken after login')).toBe('bug');
    expect(classify('Where can learners download the receipt?')).toBe('question');
    expect(classify('Please add a batch filter to the report')).toBe('change');
  });

  it('splits numbered messages into separate needs', () => {
    const needs = splitNeeds('Hi! Three things: 1) show batch code 2) can learners download the fee receipt again? 3) mark a lead as call later');
    expect(needs).toHaveLength(3);
    expect(splitNeeds('Add a holiday calendar to the LMS')).toHaveLength(1);
    expect(splitNeeds('Add a holiday calendar to the LMS. Also show exam dates on the home screen')).toHaveLength(2);
  });

  it('tags needs against what already exists', () => {
    expect(tagNeed('download the fee receipt again').tag).toBe('exists');
    expect(tagNeed('mark a lead as call later').tag).toBe('requested');
    expect(tagNeed('something brand new').tag).toBe('new');
    const c = makeCandidates('1) receipt download 2) a brand new dashboard', (i) => `c${i}`);
    expect(c.map((x) => x.picked)).toEqual([false, true]);
    expect(titleFrom('x'.repeat(80)).length).toBeLessThanOrEqual(64);
    expect(answerQuestion('where is the attendance report?')).toMatch(/Reports/);
  });
});

describe('agent cards', () => {
  const ctx = { existingAgentIds: SEED_AGENTS.map((a) => a.id), existingSubagentIds: SEED_SUBAGENTS.map((s) => s.id), knownCommandIds: COMMANDS.map((c) => c.id), now: 1 };

  it('imports the template as a draft agent with its own subagent', () => {
    const r = parseAgentCard(CARD_TEMPLATE, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.agent.status).toBe('draft');
    expect(r.agent.source).toBe('imported');
    expect(r.newSubagents[0].ownerAgentId).toBe('a11y-checker');
    expect(r.agent.subagentIds).toEqual(expect.arrayContaining(['pii-shield', 'axe-runner']));
  });

  it('the template file shipped for the team parses cleanly', () => {
    const r = parseAgentCard(templateFile, ctx);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.agent.artifactUrl).toMatch(/^https:/);
  });

  it('rejects bad JSON, missing fields, taken ids and wall breaks with plain errors', () => {
    expect(parseAgentCardText('{oops', ctx)).toMatchObject({ ok: false });
    const missing = parseAgentCard({ agent: { id: 'x1' } }, ctx);
    expect(missing.ok).toBe(false);
    const taken = parseAgentCard({ ...CARD_TEMPLATE, agent: { ...CARD_TEMPLATE.agent, id: 'intake' } }, ctx);
    expect(taken.ok).toBe(false);
    const wall = parseAgentCard({ ...CARD_TEMPLATE, agent: { ...CARD_TEMPLATE.agent, lane: 'test' }, crew: { uses: ['coding-engine'], brings: [] } }, ctx);
    expect(wall.ok).toBe(false);
    if (!wall.ok) expect(wall.errors.join(' ')).toMatch(/walls/);
  });

  it('warns about unknown subagents and commands, and round-trips', () => {
    const r = parseAgentCard({ ...CARD_TEMPLATE, crew: { uses: ['nope'], brings: [] }, commands: ['drop_table'], budget: { dailyCeiling: 1500, perJobCap: 10 } }, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.warnings.join(' ')).toMatch(/nope/);
    expect(r.warnings.join(' ')).toMatch(/drop_table/);
    expect(r.warnings.join(' ')).toMatch(/Finance/);
    const back = agentToCard(SEED_AGENTS[0], SEED_SUBAGENTS);
    expect(back.agent.id).toBe('intake');
    expect(parseAgentCard(back, { ...ctx, existingAgentIds: [] }).ok).toBe(true);
  });
});

describe('missions', () => {
  it('match on type, role and data', () => {
    const m = MISSIONS.find((x) => x.id === 'm-po-triage')!;
    expect(missionMatches(m, { type: 'gate.decided', role: 'product_owner', data: { gate: 'H1' } })).toBe(true);
    expect(missionMatches(m, { type: 'gate.decided', role: 'developer', data: { gate: 'H1' } })).toBe(false);
    expect(missionMatches(m, { type: 'gate.decided', role: 'product_owner', data: { gate: 'H2' } })).toBe(false);
    const done = completedBy(MISSIONS, [], { type: 'night.skipped', role: 'qa' });
    expect(done.map((x) => x.id)).toEqual(['m-all-night']);
    expect(completedBy(MISSIONS, ['m-all-night'], { type: 'night.skipped', role: 'qa' })).toHaveLength(0);
  });

  it('every role has missions, and ranks grow with XP', () => {
    for (const role of ['requester', 'product_owner', 'developer', 'tech_lead', 'qa', 'manager', 'head_of_tech', 'finance', 'admin', 'security', 'cloud'] as const) {
      expect(missionsFor(role).length).toBeGreaterThanOrEqual(4);
    }
    expect(xpOf(['m-all-night', 'm-all-atlas'])).toBe(70);
    expect(pilotRank(0).rank).toBe('Ground crew');
    expect(pilotRank(320).rank).toBe('Captain');
  });
});
