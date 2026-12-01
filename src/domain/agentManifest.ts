import { parseAgentCard, type AgentCard, type CardContext, type CardParseFail, type CardParseOk } from './agentCard';
import type { Lane } from './types';

/**
 * POA executor-agent manifests (TOML, schema AgentManifest in the POA handbook) → FlightDeck agent cards.
 * POA registers the agents that do its tasks with one manifest each; FlightDeck reads the same file,
 * so a team agent is described once and works in both places.
 *
 * Only the TOML the manifests use is supported: comments, `key = value` with strings, numbers,
 * booleans, arrays, inline tables, and [table] headers. Pasted text is untrusted: tables have no
 * prototype, reserved keys and duplicates are refused, and input is capped in size.
 */

export type TomlValue = string | number | boolean | TomlValue[] | { [k: string]: TomlValue };
export type TomlTable = { [k: string]: TomlValue };

export const MAX_MANIFEST_CHARS = 200_000;
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function newTable(): TomlTable {
  return Object.create(null) as TomlTable;
}

function own(t: TomlTable, k: string): TomlValue | undefined {
  return Object.prototype.hasOwnProperty.call(t, k) ? t[k] : undefined;
}

class Reader {
  private i = 0;
  constructor(private readonly s: string) {}
  get done(): boolean {
    return this.i >= this.s.length;
  }
  peek(): string {
    return this.s[this.i] ?? '';
  }
  next(): string {
    return this.s[this.i++] ?? '';
  }
  skipSpace(newlines = false): void {
    while (!this.done) {
      const c = this.peek();
      if (c === ' ' || c === '\t' || c === '\r' || (newlines && c === '\n')) this.i += 1;
      else if (c === '#') while (!this.done && this.peek() !== '\n') this.i += 1;
      else break;
    }
  }
  where(): string {
    let line = 1;
    for (let j = 0; j < this.i && j < this.s.length; j += 1) if (this.s[j] === '\n') line += 1;
    return `line ${line}`;
  }
}

function fail(r: Reader, msg: string): never {
  throw new Error(`${msg} (${r.where()})`);
}

function readKey(r: Reader): string {
  r.skipSpace();
  let key = '';
  if (r.peek() === '"' || r.peek() === "'") key = readString(r);
  else while (/[A-Za-z0-9_-]/.test(r.peek())) key += r.next();
  if (!key) fail(r, 'Expected a key');
  if (RESERVED_KEYS.has(key)) fail(r, `“${key}” can’t be used as a key`);
  r.skipSpace();
  if (r.peek() === '.') fail(r, `Dotted keys aren’t supported here: write ${key} = { … } as an inline table`);
  return key;
}

function readUnicode(r: Reader, digits: number): string {
  let hex = '';
  for (let k = 0; k < digits; k += 1) hex += r.next();
  if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length !== digits) fail(r, 'Bad \\u escape in a string');
  const code = parseInt(hex, 16);
  if (code > 0x10ffff) fail(r, 'Bad \\U escape in a string');
  return String.fromCodePoint(code);
}

function readString(r: Reader): string {
  const quote = r.next();
  let out = '';
  while (!r.done && r.peek() !== quote) {
    const c = r.next();
    if (c === '\n') fail(r, 'Strings must end on the same line');
    if (c === '\\' && quote === '"') {
      const e = r.next();
      const map: Record<string, string> = { n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\', b: '\b', f: '\f' };
      if (e === 'u') out += readUnicode(r, 4);
      else if (e === 'U') out += readUnicode(r, 8);
      else if (e in map) out += map[e];
      else fail(r, `Unknown escape \\${e === '\n' ? 'newline' : e}`);
    } else out += c;
  }
  if (r.next() !== quote) fail(r, 'Unclosed string');
  return out;
}

function setOwn(r: Reader, t: TomlTable, k: string, v: TomlValue): void {
  if (Object.prototype.hasOwnProperty.call(t, k)) fail(r, `“${k}” is set twice`);
  t[k] = v;
}

function readValue(r: Reader, depth = 0): TomlValue {
  if (depth > 32) fail(r, 'Values are nested too deeply');
  r.skipSpace();
  const c = r.peek();
  if (c === '"' || c === "'") return readString(r);
  if (c === '[') {
    r.next();
    const arr: TomlValue[] = [];
    for (;;) {
      r.skipSpace(true);
      if (r.done) fail(r, 'Unclosed array');
      if (r.peek() === ']') {
        r.next();
        return arr;
      }
      arr.push(readValue(r, depth + 1));
      r.skipSpace(true);
      if (r.peek() === ',') r.next();
      else if (r.peek() !== ']') fail(r, 'Expected , or ] in an array');
    }
  }
  if (c === '{') {
    r.next();
    const t = newTable();
    for (;;) {
      r.skipSpace();
      if (r.done) fail(r, 'Unclosed inline table');
      if (r.peek() === '}') {
        r.next();
        return t;
      }
      const k = readKey(r);
      if (r.next() !== '=') fail(r, `Expected = after ${k}`);
      setOwn(r, t, k, readValue(r, depth + 1));
      r.skipSpace();
      if (r.peek() === ',') r.next();
      else if (r.peek() !== '}') fail(r, 'Expected , or } in an inline table');
    }
  }
  let raw = '';
  while (!r.done && !/[\s,\]}#]/.test(r.peek())) raw += r.next();
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^[+-]?\d+(\.\d+)?$/.test(raw)) return Number(raw);
  return fail(r, `Unsupported value "${raw || r.peek()}"`);
}

function endOfLine(r: Reader): void {
  r.skipSpace();
  if (!r.done && r.peek() !== '\n') fail(r, 'Expected a new line');
}

/** Parse the TOML subset used by agent manifests. Throws with a line number on errors. */
export function parseToml(text: string): TomlTable {
  if (text.length > MAX_MANIFEST_CHARS) throw new Error(`The manifest is too long (over ${MAX_MANIFEST_CHARS.toLocaleString('en-IN')} characters)`);
  const r = new Reader(text.replace(/^﻿/, ''));
  const root = newTable();
  let table = root;
  while (!r.done) {
    r.skipSpace(true);
    if (r.done) break;
    if (r.peek() === '[') {
      r.next();
      if (r.peek() === '[') fail(r, 'Arrays of tables ([[…]]) aren’t supported');
      const name = readKey(r);
      if (r.next() !== ']') fail(r, 'Expected ] after the table name');
      endOfLine(r);
      const t = newTable();
      setOwn(r, root, name, t);
      table = t;
      continue;
    }
    const k = readKey(r);
    if (r.next() !== '=') fail(r, `Expected = after ${k}`);
    setOwn(r, table, k, readValue(r));
    endOfLine(r);
  }
  return root;
}

const str = (v: TomlValue | undefined): string => (typeof v === 'string' ? v : '');

function strs(v: TomlValue | undefined, field: string, notes: string[]): string[] {
  if (!Array.isArray(v)) return [];
  const kept = v.filter((x): x is string => typeof x === 'string');
  if (kept.length !== v.length) notes.push(`${field}: only text items are read; ${v.length - kept.length} other item(s) were skipped.`);
  return kept;
}

function tableOf(v: TomlValue | undefined): TomlTable {
  return v && typeof v === 'object' && !Array.isArray(v) ? v : newTable();
}

/** Lane from the task types POA routes to the agent (free-form capabilities are ignored). */
function laneFor(taskTypes: string[]): Lane {
  const types = taskTypes.map((x) => x.toUpperCase());
  if (types.includes('UI_DESIGN')) return 'business';
  if (types.length && types.every((x) => x === 'TESTING' || x.endsWith('_TESTING'))) return 'test';
  return 'build';
}

/** Only permissions with a clear catalogue equivalent are mapped; others stay as-is and the import warns. */
const PERMISSION_TO_COMMAND: Record<string, string> = {
  read_repo: 'read_code',
  create_branch: 'create_branch',
  run_tests: 'run_sandbox_tests',
};

const SECRET_KEY = /(token|secret|password|passwd|api[_-]?key|credential|bearer)/i;
const SECRET_VALUE = /(\bsk-[A-Za-z0-9_-]{6,}|\bBearer\s+\S{8,}|[?&](api[_-]?key|token|access_token|secret)=)/i;

/** Secrets in a manifest must be references (env:NAME), never pasted values. Walks tables and arrays. */
export function findPastedSecrets(v: TomlValue, path = ''): string[] {
  if (Array.isArray(v)) return v.flatMap((x, i) => findPastedSecrets(x, `${path}[${i}]`));
  if (v && typeof v === 'object') {
    return Object.keys(v).flatMap((k) => {
      const here = path ? `${path}.${k}` : k;
      const child = v[k];
      if (typeof child === 'string') {
        const keyLooksSecret = SECRET_KEY.test(k) && !k.endsWith('_ref') && !child.startsWith('env:');
        return keyLooksSecret || SECRET_VALUE.test(child) ? [here] : [];
      }
      if (Array.isArray(child) && SECRET_KEY.test(k) && child.some((x) => typeof x === 'string' && !x.startsWith('env:'))) return [here];
      return findPastedSecrets(child, here);
    });
  }
  return typeof v === 'string' && SECRET_VALUE.test(v) ? [path] : [];
}

function slugId(raw: string): string {
  const s = raw.toLowerCase().slice(0, 80).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!s) return 'poa-agent';
  return /^[a-z]/.test(s) ? s : `a-${s}`;
}

/** Map a POA AgentManifest onto a FlightDeck agent card (pure; no checks against the floor yet). */
export function manifestToCard(m: TomlTable, notes: string[] = []): AgentCard {
  const taskTypes = strs(own(m, 'supported_task_types'), 'supported_task_types', notes);
  const caps = strs(own(m, 'capabilities'), 'capabilities', notes);
  const perms = strs(own(m, 'permissions'), 'permissions', notes);
  const adapter = tableOf(own(m, 'adapter'));
  const cfg = tableOf(own(adapter, 'config'));
  const rel = own(m, 'reliability');
  const reliability = typeof rel === 'number' && rel >= 0 && rel <= 1 ? rel : undefined;
  if (typeof rel === 'number' && reliability === undefined) notes.push('reliability must be between 0 and 1 (eg 0.6); it was ignored.');
  const isolated = str(own(m, 'execution_mode')).includes('worktree');
  const lane = laneFor(taskTypes);
  const unmapped = perms.filter((p) => !PERMISSION_TO_COMMAND[p]);
  if (unmapped.length) notes.push(`Permissions with no catalogue command yet: ${unmapped.join(', ')}. They stay blocked (L3) until the pipeline owner maps them.`);
  const name = str(own(m, 'name'));
  const id = str(own(m, 'id'));
  const version = str(own(m, 'version'));
  return {
    cardVersion: '1.0',
    agent: {
      id: slugId(id),
      name: (name || id).slice(0, 80),
      mission: (str(own(m, 'description')) || `Takes POA tasks of type ${taskTypes.join(', ') || 'any'}.`).slice(0, 400),
      lane,
      phase: 1,
      owner: (str(own(m, 'owner')) || 'Team agent (POA manifest)').slice(0, 80),
      icon: lane === 'business' ? 'palette' : lane === 'test' ? 'flask-conical' : 'code-xml',
      color: lane === 'business' ? '#257DE0' : lane === 'test' ? '#00B894' : '#F47230',
    },
    brain: {
      provider: 'ai-api',
      model: (str(own(m, 'model')) || 'Remote agent (its own model)').slice(0, 80),
      tier: 'balanced',
      note: `POA adapter: ${str(own(adapter, 'type')) || 'unknown'}${str(own(cfg, 'tool')) ? ` · tool ${str(own(cfg, 'tool'))}` : ''}${version ? ` · v${version}` : ''}`.slice(0, 200),
    },
    work: {
      starts: [`A task contract of type ${taskTypes.join(', ') || 'any'} from POA, passed through Flight Control`],
      reads: ['Task contract: objective, scope, business rules, edge cases, acceptance criteria, code evidence', ...(taskTypes.includes('UI_DEVELOPMENT') ? ['Approved design handoff (version hash)'] : [])],
      writes: ['Agent result with evidence (diff, test output)', ...strs(own(m, 'responsibilities'), 'responsibilities', notes)],
      handsTo: ['POA task verifier (V1–V4)', 'Flight Control'],
      never: ['Merges, approves or verifies its own work', ...(isolated ? ['Writes outside its isolated worktree'] : [])],
    },
    crew: { uses: ['pii-shield', 'kg-navigator', 'cost-meter'], brings: [] },
    contextPack: [...caps, ...strs(own(m, 'technologies'), 'technologies', notes)],
    commands: perms.map((p) => PERMISSION_TO_COMMAND[p] ?? p),
    budget: { dailyCeiling: 1000, perJobCap: 150 },
    readback: { inputs: ['task key', 'contract version', 'acceptance criteria'], outputs: ['agent result', 'evidence'] },
    evals: reliability === undefined ? {} : { firstPass: reliability },
  };
}

export function parseAgentManifestText(text: string, ctx: CardContext): CardParseOk | CardParseFail {
  let toml: TomlTable;
  try {
    toml = parseToml(text);
  } catch (err: unknown) {
    return { ok: false, errors: [`This is not a manifest FlightDeck can read: ${err instanceof Error ? err.message : 'unknown error'}`] };
  }
  const missing = ['id', 'name', 'description'].filter((k) => !str(own(toml, k)));
  if (missing.length) return { ok: false, errors: missing.map((k) => `${k}: required in a POA manifest`) };
  const secrets = findPastedSecrets(toml);
  if (secrets.length) {
    return { ok: false, errors: secrets.map((k) => `${k}: looks like a pasted secret. Use a reference such as auth_ref = "env:NAME"; secrets live in the secrets store.`) };
  }
  const notes: string[] = [];
  const r = parseAgentCard(manifestToCard(toml, notes), ctx);
  if (!r.ok) return r;
  const intro = [
    'Read from a POA manifest: lane, commands and never-list were mapped from task types and permissions. Check them before it goes past Draft.',
    'POA calls this agent through its adapter; in FlightDeck every hand-off still goes through Flight Control with a readback.',
  ];
  return { ...r, warnings: [...intro, ...notes, ...r.warnings] };
}

/** The example manifest from the POA handbook (agents/frontend.toml). */
export const MANIFEST_TEMPLATE = `# POA executor agent manifest (agents/frontend.toml)
id = "frontend-mcp"
name = "Frontend agent (MCP)"
description = "Implements React UI changes."
version = "1.0.0"
responsibilities = ["Implement UI changes", "Write component tests"]
capabilities = ["ui.react", "tests.jest"]
supported_task_types = ["UI_DEVELOPMENT", "TESTING"]
technologies = ["TypeScript", "React"]
permissions = ["read_repo", "write_worktree"]
execution_mode = "isolated_worktree"
reliability = 0.6

[adapter]
type = "mcp"
config = { url = "https://agents.example.com/mcp", tool = "execute_task", auth_ref = "env:FRONTEND_AGENT_TOKEN" }
`;
