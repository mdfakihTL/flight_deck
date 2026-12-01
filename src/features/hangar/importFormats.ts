import { CARD_TEMPLATE, parseAgentCardText, type CardContext } from '../../domain/agentCard';
import { MANIFEST_TEMPLATE, parseAgentManifestText } from '../../domain/agentManifest';
import type { Agent, Subagent } from '../../domain/types';

/**
 * Formats the Import page understands. Each one turns pasted text into a draft agent on the floor.
 * The FlightDeck agent card (JSON) and the POA executor manifest (TOML) the developers' POA uses.
 * Another format slots in by adding one entry to IMPORT_FORMATS — the page, upload, checks and preview stay the same.
 */

export type ImportResult =
  | { ok: true; agent: Agent; newSubagents: Subagent[]; warnings: string[] }
  | { ok: false; errors: string[] };

export interface ImportFormat {
  id: string;
  label: string;
  /** File endings the upload accepts for this format. */
  extensions: string[];
  /** Highlighting hint for the editor and the template download. */
  language: 'json' | 'toml';
  /** Does this text look like this format? Used to auto-detect pasted text. */
  detect: (text: string) => boolean;
  parse: (text: string, ctx: CardContext) => ImportResult;
  template: { filename: string; text: string };
}

const cardFormat: ImportFormat = {
  id: 'card',
  label: 'Agent card (.json)',
  extensions: ['.json'],
  language: 'json',
  detect: (text) => text.trimStart().startsWith('{'),
  parse: (text, ctx) => {
    const r = parseAgentCardText(text, ctx);
    return r.ok ? { ok: true, agent: r.agent, newSubagents: r.newSubagents, warnings: r.warnings } : { ok: false, errors: r.errors };
  },
  template: { filename: 'agent-card.template.json', text: `${JSON.stringify(CARD_TEMPLATE, null, 2)}\n` },
};

/** POA executor manifests: the developers' POA registers its agents with these TOML files. */
const manifestFormat: ImportFormat = {
  id: 'poa-manifest',
  label: 'POA agent manifest (.toml)',
  extensions: ['.toml'],
  language: 'toml',
  detect: (text) => !text.trimStart().startsWith('{') && (/^\s*[A-Za-z0-9_-]+\s*=/m.test(text) || /^\s*\[[A-Za-z0-9_ -]+\]\s*$/m.test(text)),
  parse: (text, ctx) => {
    const r = parseAgentManifestText(text, ctx);
    return r.ok ? { ok: true, agent: r.agent, newSubagents: r.newSubagents, warnings: r.warnings } : { ok: false, errors: r.errors };
  },
  template: { filename: 'poa-agent-manifest.template.toml', text: MANIFEST_TEMPLATE },
};

export const IMPORT_FORMATS: ImportFormat[] = [cardFormat, manifestFormat];

export function formatById(id: string): ImportFormat {
  return IMPORT_FORMATS.find((f) => f.id === id) ?? cardFormat;
}

/** Pick a format from the file name first, then from the text itself. */
export function detectFormat(text: string, filename?: string): ImportFormat {
  if (filename) {
    const lower = filename.toLowerCase();
    const byName = IMPORT_FORMATS.find((f) => f.extensions.some((ext) => lower.endsWith(ext)));
    if (byName) return byName;
  }
  return IMPORT_FORMATS.find((f) => f.detect(text)) ?? cardFormat;
}

export function acceptedExtensions(): string[] {
  return IMPORT_FORMATS.flatMap((f) => f.extensions);
}

/**
 * Parse with a format, then apply the checks every format shares:
 * subagents the agent brings must not reuse names already on the floor.
 */
export function parseImport(format: ImportFormat, text: string, ctx: CardContext): ImportResult {
  if (!text.trim()) return { ok: false, errors: [] };
  const r = format.parse(text, ctx);
  if (!r.ok) return r;
  const clashes = r.newSubagents.filter((s) => ctx.existingSubagentIds.includes(s.id)).map((s) => `crew.brings: a subagent called “${s.id}” already exists on the floor. Rename it in the card.`);
  return clashes.length ? { ok: false, errors: clashes } : r;
}
