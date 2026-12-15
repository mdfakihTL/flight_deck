import { describe, expect, it } from 'vitest';
import { buildById } from '../../../domain/teamAgents';
import { ALL_QUESTIONS, JIRA_TICKETS, REQUEST, SECTIONS, STANDARDS } from './runData';

describe('architecture run replay', () => {
  it('matches the agent’s worked example', () => {
    expect(STANDARDS.reduce((n, s) => n + s.met, 0)).toBe(62);
    expect(SECTIONS).toHaveLength(19);
    expect(SECTIONS[17]).toBe('Mandatory standards compliance');
    expect(ALL_QUESTIONS).toHaveLength(REQUEST.toAsk);
    expect(new Set(ALL_QUESTIONS.map((q) => q.decision)).size).toBe(ALL_QUESTIONS.length);
    expect(JIRA_TICKETS.filter((t) => t.type === 'Epic')).toHaveLength(1);
  });

  it('every question offers at least two options and a valid pick', () => {
    for (const q of ALL_QUESTIONS) {
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(q.picked).toBeGreaterThanOrEqual(0);
      expect(q.picked).toBeLessThan(q.options.length);
      if (q.picked !== 0) expect(q.agentNote, q.id).toBeTruthy();
    }
  });

  it('the team page links to the walkthrough', () => {
    expect(buildById('architecture-agent')?.walkthrough).toBe('/team/architecture');
  });
});
