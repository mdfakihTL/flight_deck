import { describe, expect, it } from 'vitest';
import { SEED_AGENTS } from '../data/agents';
import { COMMANDS } from '../data/commands';
import { SEED_SUBAGENTS } from '../data/subagents';
import { findPastedSecrets, MANIFEST_TEMPLATE, manifestToCard, parseAgentManifestText, parseToml } from './agentManifest';

const ctx = { existingAgentIds: SEED_AGENTS.map((a) => a.id), existingSubagentIds: SEED_SUBAGENTS.map((s) => s.id), knownCommandIds: COMMANDS.map((c) => c.id), now: 1 };
const lines = (...l: string[]): string => `${l.join('\n')}\n`;

describe('TOML subset', () => {
  it('reads the example manifest', () => {
    const t = parseToml(MANIFEST_TEMPLATE);
    expect(t.id).toBe('frontend-mcp');
    expect(t.reliability).toBe(0.6);
    expect(t.capabilities).toEqual(['ui.react', 'tests.jest']);
    expect(t.adapter).toMatchObject({ type: 'mcp', config: { tool: 'execute_task', auth_ref: 'env:FRONTEND_AGENT_TOKEN' } });
  });

  it('handles comments, booleans, multi-line arrays and escapes', () => {
    const t = parseToml(lines('a = true # yes', 'b = [', '  "x",', '  "y\\"z",', ']', 'c = -3', '[s]', "d = 'lit'"));
    expect(t).toEqual({ a: true, b: ['x', 'y"z'], c: -3, s: { d: 'lit' } });
  });

  it('reports errors with a line number', () => {
    expect(() => parseToml(lines('a = '))).toThrow(/line/);
    expect(() => parseToml(lines('a = "open'))).toThrow(/same line/);
    expect(() => parseToml(lines('[t'))).toThrow();
  });
});

describe('agent manifest → agent card', () => {
  it('maps lane, commands, evals and the adapter', () => {
    const card = manifestToCard(parseToml(MANIFEST_TEMPLATE));
    expect(card.agent.lane).toBe('build');
    expect(card.commands).toEqual(['read_code', 'write_worktree']);
    expect(card.evals.firstPass).toBe(0.6);
    expect(card.evals.readbackMatch).toBeUndefined();
    expect(card.brain.note).toMatch(/mcp/);
    expect(card.work.never.join(' ')).toMatch(/worktree/);
    expect(manifestToCard(parseToml(lines('id = "ux"', 'name = "UX"', 'description = "Designs."', 'supported_task_types = ["UI_DESIGN"]'))).agent.lane).toBe('business');
    expect(manifestToCard(parseToml(lines('id = "t"', 'name = "T"', 'description = "Tests."', 'supported_task_types = ["TESTING"]'))).agent.lane).toBe('test');
    expect(manifestToCard(parseToml(lines('id = "fe"', 'name = "FE"', 'description = "x"', 'capabilities = ["design-system"]', 'supported_task_types = ["UI_DEVELOPMENT"]'))).agent.lane).toBe('build');
  });

  it('imports as a draft agent with notes, warning about unmapped permissions', () => {
    const r = parseAgentManifestText(MANIFEST_TEMPLATE, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.agent.status).toBe('draft');
    expect(r.agent.id).toBe('frontend-mcp');
    expect(r.warnings[0]).toMatch(/agent manifest/);
    expect(r.warnings.join(' ')).toMatch(/write_worktree/);
  });

  it('refuses broken TOML, missing fields and pasted secrets', () => {
    expect(parseAgentManifestText('id = ', ctx).ok).toBe(false);
    expect(parseAgentManifestText(lines('id = "x1"'), ctx).ok).toBe(false);
    const secret = parseAgentManifestText(`${MANIFEST_TEMPLATE}api_key = "sk-live-123"\n`, ctx);
    expect(secret.ok).toBe(false);
    if (!secret.ok) expect(secret.errors[0]).toMatch(/secret/);
    expect(findPastedSecrets({ adapter: { config: { token: 'abc' } } })).toEqual(['adapter.config.token']);
    expect(findPastedSecrets({ adapter: { config: { auth_ref: 'env:X' } } })).toEqual([]);
  });
});

describe('hostile manifests', () => {
  it('refuses reserved keys and duplicates instead of changing prototypes', () => {
    expect(() => parseToml(lines('__proto__ = { id = "x" }'))).toThrow(/can’t be used/);
    expect(() => parseToml(lines('[__proto__]', 'id = "x"'))).toThrow(/can’t be used/);
    expect(() => parseToml(lines('a = 1', 'a = 2'))).toThrow(/set twice/);
    expect(() => parseToml(lines('[adapter]', 'type = "mcp"', '[adapter]', 'type = "http"'))).toThrow(/set twice/);
    expect(parseAgentManifestText(lines('__proto__ = { id = "x", api_key = "sk-live-123456" }', 'name = "n"', 'description = "d"'), ctx).ok).toBe(false);
  });

  it('finds secrets in arrays and in values, not only in key names', () => {
    expect(findPastedSecrets(parseToml(lines('tokens = ["abc"]')))).toEqual(['tokens']);
    expect(findPastedSecrets(parseToml(lines('headers = [{ api_key = "x" }]')))).toEqual(['headers[0].api_key']);
    expect(findPastedSecrets(parseToml(lines('auth = "Bearer abcdefghijk"')))).toEqual(['auth']);
    expect(findPastedSecrets(parseToml(lines('url = "https://x.example/?api_key=1"')))).toEqual(['url']);
    expect(findPastedSecrets(parseToml(MANIFEST_TEMPLATE))).toEqual([]);
  });

  it('stays fast and bounded on large or odd input', () => {
    const t0 = Date.now();
    const card = manifestToCard(parseToml(lines(`id = "${'-'.repeat(100_000)}a"`, 'name = "n"', 'description = "d"')));
    expect(card.agent.id).toBe('manifest-agent');
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(() => parseToml('x'.repeat(250_000))).toThrow(/too long/);
    expect(() => parseToml(`a = ${'['.repeat(100)}`)).toThrow();
  });

  it('decodes unicode escapes and explains unsupported syntax', () => {
    expect(parseToml(lines('a = "caf\\u00e9"')).a).toBe('café');
    expect(() => parseToml('a = "x\\\ny"\n')).toThrow();
    expect(() => parseToml(lines('[adapter.config]', 'url = "x"'))).toThrow(/inline table/);
    expect(parseToml(lines('[ adapter ]', 'type = "mcp"')).adapter).toMatchObject({ type: 'mcp' });
    expect(() => parseToml(lines('[a] x = 1'))).toThrow(/new line/);
  });

  it('flags odd values instead of trusting them', () => {
    const notes: string[] = [];
    const card = manifestToCard(parseToml(lines('id = "x1"', 'name = "X"', 'description = "d"', 'reliability = 60', 'capabilities = [1, "ui"]')), notes);
    expect(card.evals.firstPass).toBeUndefined();
    expect(notes.join(' ')).toMatch(/between 0 and 1/);
    expect(notes.join(' ')).toMatch(/capabilities/);
  });
});
