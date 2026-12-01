import { describe, expect, it } from 'vitest';
import { SEED_AGENTS } from '../data/agents';
import { SEED_SUBAGENTS } from '../data/subagents';
import { agentMaySpend, forecastMonthEnd, healthOf, maySpend, roi, runOutDay, usedRatio, valueOf } from './budget';
import { attachSubagent, canUseSubagent, checkerModelWarning, detachSubagent, trustRank, trustScore } from './crew';
import { agentActiveIn, eraInfo, integrationMode, usesTdrf } from './era';
import { can, canSeeArtifact, DEFAULT_PERMISSIONS, rolesWith, setPermission } from './roles';

const sub = (id: string) => SEED_SUBAGENTS.find((s) => s.id === id)!;
const agent = (id: string) => SEED_AGENTS.find((a) => a.id === id)!;

describe('roles and walls', () => {
  it('builders never see hidden tests; testers never see build prompts', () => {
    expect(canSeeArtifact(DEFAULT_PERMISSIONS, 'developer', 'hidden_tests').visible).toBe(false);
    expect(canSeeArtifact(DEFAULT_PERMISSIONS, 'qa', 'hidden_tests').visible).toBe(true);
    expect(canSeeArtifact(DEFAULT_PERMISSIONS, 'qa', 'agent_prompts').visible).toBe(false);
    expect(canSeeArtifact(DEFAULT_PERMISSIONS, 'requester', 'code_diff').visible).toBe(false);
    expect(canSeeArtifact(DEFAULT_PERMISSIONS, 'requester', 'brd').visible).toBe(true);
  });

  it('wall-locked cells refuse to turn on, other cells change immutably', () => {
    const blocked = setPermission(DEFAULT_PERMISSIONS, 'developer', 'see.hiddenTests', true);
    expect(blocked.blocked?.reason).toMatch(/Builders never see/);
    expect(blocked.perms).toBe(DEFAULT_PERMISSIONS);
    const ok = setPermission(DEFAULT_PERMISSIONS, 'qa', 'request.hold', true);
    expect(ok.perms.qa).toContain('request.hold');
    expect(DEFAULT_PERMISSIONS.qa).not.toContain('request.hold');
    const off = setPermission(ok.perms, 'qa', 'request.hold', false);
    expect(off.perms.qa).not.toContain('request.hold');
  });

  it('can() respects locks even if a permission were present', () => {
    const forced = { ...DEFAULT_PERMISSIONS, developer: [...DEFAULT_PERMISSIONS.developer, 'see.hiddenTests' as const] };
    expect(can(forced, 'developer', 'see.hiddenTests')).toBe(false);
  });

  it('lists who holds a permission', () => {
    expect(rolesWith(DEFAULT_PERMISSIONS, 'level.L3')).toEqual(expect.arrayContaining(['manager', 'head_of_tech']));
  });
});

describe('budgets', () => {
  it('health thresholds at 50/80/100%', () => {
    expect(healthOf(0.2)).toBe('ok');
    expect(healthOf(0.55)).toBe('watch');
    expect(healthOf(0.85)).toBe('warn');
    expect(healthOf(1.01)).toBe('over');
    expect(usedRatio({ monthly: 0, spentMTD: 5 })).toBe(1);
  });

  it('forecasts and run-out day', () => {
    expect(forecastMonthEnd(1500, 15, 30)).toBe(3000);
    expect(runOutDay({ monthly: 2000, spentMTD: 1500 }, 15, 30)).toBe(20);
    expect(runOutDay({ monthly: 5000, spentMTD: 1500 }, 15, 30)).toBeNull();
  });

  it('policies at 100%, urgent work always continues', () => {
    const over = { monthly: 100, spentMTD: 120 };
    expect(maySpend({ ...over, policy: 'pause_non_urgent' }, 'normal').allowed).toBe(false);
    expect(maySpend({ ...over, policy: 'pause_non_urgent' }, 'urgent').allowed).toBe(true);
    expect(maySpend({ ...over, policy: 'soft_limit' }, 'normal').allowed).toBe(true);
    expect(maySpend({ ...over, policy: 'ask_head' }, 'high').allowed).toBe(false);
    expect(maySpend({ monthly: 100, spentMTD: 10, policy: 'ask_head' }, 'low').allowed).toBe(true);
  });

  it('agent ceilings and value maths', () => {
    expect(agentMaySpend(999, 1000).allowed).toBe(true);
    expect(agentMaySpend(1000, 1000).allowed).toBe(false);
    expect(valueOf(38)).toBe(136800);
    expect(roi(136800, 28300)).toBeCloseTo(4.83, 1);
    expect(roi(10, 0)).toBe(0);
  });
});

describe('subagent sharing and walls', () => {
  it('shared services serve everyone', () => {
    expect(canUseSubagent(sub('pii-shield'), agent('coding')).ok).toBe(true);
  });

  it('the Hidden Test Writer never serves the Coding agent', () => {
    const r = canUseSubagent(sub('hidden-test-writer'), agent('coding'));
    expect(r.ok).toBe(false);
  });

  it('a lane-private, non-exclusive subagent is stopped by the wall', () => {
    const r = canUseSubagent(sub('test-runner'), agent('coding'));
    expect(r.ok).toBe(false);
    expect(r.wall).toBe(true);
  });

  it('wall-safe subagents may cross, with a reason', () => {
    const r = canUseSubagent(sub('code-mapper'), agent('testing'));
    expect(r.ok).toBe(true);
    expect(r.reason).toMatch(/stateless/);
  });

  it('attach and detach update both sides immutably', () => {
    const agents = SEED_AGENTS;
    const subs = SEED_SUBAGENTS;
    const added = attachSubagent(agents, subs, 'plain-writer', 'testing');
    expect(added.check.ok).toBe(true);
    expect(added.agents.find((a) => a.id === 'testing')!.subagentIds).toContain('plain-writer');
    expect(added.subs.find((s) => s.id === 'plain-writer')!.usedBy).toContain('testing');
    expect(agents.find((a) => a.id === 'testing')!.subagentIds).not.toContain('plain-writer');
    const removed = detachSubagent(added.agents, added.subs, 'plain-writer', 'testing');
    expect(removed.agents.find((a) => a.id === 'testing')!.subagentIds).not.toContain('plain-writer');
    const refused = attachSubagent(agents, subs, 'hidden-test-writer', 'coding');
    expect(refused.check.ok).toBe(false);
    expect(refused.agents).toBe(agents);
  });

  it('trust ranks and the checker-model rule', () => {
    expect(trustRank(trustScore({ readbackMatch: 0.97, firstPass: 0.93, jobsDone: 400 }))).toBe('Captain');
    expect(trustRank(40)).toBe('Rookie');
    expect(checkerModelWarning('test', 'Claude Sonnet 5.5', ['Claude Sonnet 5.5'])).toMatch(/blind spots/);
    expect(checkerModelWarning('build', 'Claude Sonnet 5.5', ['Claude Sonnet 5.5'])).toBeNull();
  });
});

describe('eras', () => {
  it('phases unlock agents and change how TDRF/JIRA are used', () => {
    expect(agentActiveIn({ phase: 2 }, 'pilot')).toBe(false);
    expect(agentActiveIn({ phase: 2 }, 'scale')).toBe(true);
    expect(integrationMode('pilot')).toBe('connected');
    expect(usesTdrf('unified')).toBe(false);
    expect(eraInfo('company').agentsTarget).toBe(40);
  });
});
