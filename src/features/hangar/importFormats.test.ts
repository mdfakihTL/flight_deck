import { describe, expect, it } from 'vitest';
import { MANIFEST_TEMPLATE } from '../../domain/agentManifest';
import { detectFormat } from './importFormats';

describe('detectFormat', () => {
  it('picks the agent card for JSON text', () => {
    expect(detectFormat('  {"id": "x"}').id).toBe('card');
  });

  it('picks the manifest for the example template', () => {
    expect(detectFormat(MANIFEST_TEMPLATE).id).toBe('toml-manifest');
  });

  it('picks the manifest when id is not the first key', () => {
    expect(detectFormat('# frontend agent\nname = "Frontend"\nid = "frontend"\n').id).toBe('toml-manifest');
  });

  it('picks the manifest for a table-only start', () => {
    expect(detectFormat('[adapter]\nkind = "mcp"\n').id).toBe('toml-manifest');
  });

  it('trusts the file name over the text', () => {
    expect(detectFormat('{"id": "x"}', 'agent.TOML').id).toBe('toml-manifest');
    expect(detectFormat('id = "x"', 'card.json').id).toBe('card');
  });

  it('falls back to the agent card for plain prose', () => {
    expect(detectFormat('hello there').id).toBe('card');
  });
});
