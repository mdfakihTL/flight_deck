import type { Lane } from '../types';
import type { KgEdge, KgEdgeType, KgGraph, KgNode } from './types';

/** Graph questions agents ask through the gateway. Retired rows are always ignored. */

export function liveGraph(g: KgGraph): KgGraph {
  const nodes = g.nodes.filter((n) => !n.retired);
  const ids = new Set(nodes.map((n) => n.id));
  return { nodes, edges: g.edges.filter((e) => ids.has(e.src) && ids.has(e.dst)) };
}

export function nodeById(g: KgGraph, id: string): KgNode | undefined {
  return g.nodes.find((n) => n.id === id && !n.retired);
}

export function outgoing(g: KgGraph, id: string, type?: KgEdgeType): KgEdge[] {
  return g.edges.filter((e) => e.src === id && (!type || e.type === type));
}

export function incoming(g: KgGraph, id: string, type?: KgEdgeType): KgEdge[] {
  return g.edges.filter((e) => e.dst === id && (!type || e.type === type));
}

function nodesOf(g: KgGraph, ids: string[]): KgNode[] {
  return ids.map((id) => nodeById(g, id)).filter((n): n is KgNode => Boolean(n));
}

/** "What else writes this column?" — Column ← WRITES ← Query ← RUNS ← Symbol. */
export function whoWrites(g: KgGraph, columnId: string): KgNode[] {
  const queries = incoming(g, columnId, 'WRITES').map((e) => e.src);
  const symbols = queries.flatMap((q) => incoming(g, q, 'RUNS').map((e) => e.src));
  return nodesOf(g, Array.from(new Set(symbols)));
}

export function whoReads(g: KgGraph, columnId: string): KgNode[] {
  const queries = incoming(g, columnId, 'READS').map((e) => e.src);
  const symbols = queries.flatMap((q) => incoming(g, q, 'RUNS').map((e) => e.src));
  return nodesOf(g, Array.from(new Set(symbols)));
}

export function isHiddenTest(n: KgNode): boolean {
  return n.type === 'Test' && (n.props.suite === 'acceptance' || n.props.hidden === true);
}

/** Tests covering a symbol. The build lane never sees hidden acceptance tests (walls apply to the graph). */
export function testsFor(g: KgGraph, symbolId: string, lane: Lane | 'leadership'): { visible: KgNode[]; hiddenCount: number } {
  const tests = nodesOf(g, outgoing(g, symbolId, 'TESTED_BY').map((e) => e.dst));
  const canSeeHidden = lane === 'test' || lane === 'leadership';
  const visible = tests.filter((t) => canSeeHidden || !isHiddenTest(t));
  return { visible, hiddenCount: tests.length - visible.length };
}

export function callersOf(g: KgGraph, symbolId: string): KgNode[] {
  return nodesOf(g, incoming(g, symbolId, 'CALLS').map((e) => e.src));
}

export interface Neighborhood {
  nodes: KgNode[];
  edges: KgEdge[];
}

/** Walk out `depth` steps in both directions from the start nodes. */
export function neighborhood(g: KgGraph, startIds: string[], depth: number): Neighborhood {
  const seen = new Set(startIds.filter((id) => nodeById(g, id)));
  let frontier = Array.from(seen);
  for (let d = 0; d < depth; d += 1) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const e of g.edges) {
        const other = e.src === id ? e.dst : e.dst === id ? e.src : null;
        if (other && !seen.has(other) && nodeById(g, other)) {
          seen.add(other);
          next.push(other);
        }
      }
    }
    frontier = next;
  }
  const nodes = nodesOf(g, Array.from(seen));
  const ids = new Set(nodes.map((n) => n.id));
  return { nodes, edges: g.edges.filter((e) => ids.has(e.src) && ids.has(e.dst)) };
}

export interface PackTable {
  table: string;
  access: 'WRITE' | 'READ';
  columns: string[];
}

export interface ContextPack {
  endpoint: string;
  edit: { file: string; symbol: string }[];
  tables: PackTable[];
  alsoWrites: { symbol: string; file: string; column: string }[];
  keepGreen: string[];
  hiddenTests: number;
  copyStyle: string[];
  docs: string[];
  fence: { name: string; exists: boolean }[];
}

function fileOf(g: KgGraph, symbolId: string): string {
  const def = incoming(g, symbolId, 'DEFINES')[0];
  return def ? nodeById(g, def.src)?.name ?? '' : '';
}

function columnTable(col: string): string {
  return col.split('.')[0] ?? col;
}

/**
 * The context pack builder: start from the endpoint the spec names, walk the call chain,
 * collect the tables it touches, the other writers (blast radius), tests and docs.
 */
export function contextPack(g: KgGraph, endpointId: string, lane: Lane | 'leadership' = 'build'): ContextPack {
  const ep = nodeById(g, endpointId);
  const handlers = outgoing(g, endpointId, 'HANDLED_BY').map((e) => e.dst);
  const chain = new Set<string>(handlers);
  let frontier = handlers;
  for (let i = 0; i < 2; i += 1) {
    const next = frontier.flatMap((id) => outgoing(g, id, 'CALLS').map((e) => e.dst)).filter((id) => !chain.has(id));
    next.forEach((id) => chain.add(id));
    frontier = next;
  }
  const symbols = nodesOf(g, Array.from(chain));
  const queries = symbols.flatMap((s) => outgoing(g, s.id, 'RUNS').map((e) => e.dst));
  const writes = new Map<string, Set<string>>();
  const reads = new Map<string, Set<string>>();
  const writtenCols = new Set<string>();
  for (const q of queries) {
    for (const e of outgoing(g, q)) {
      const col = nodeById(g, e.dst);
      if (!col || col.type !== 'Column') continue;
      const table = columnTable(col.name);
      const short = col.name.split('.')[1] ?? col.name;
      const target = e.type === 'WRITES' ? writes : e.type === 'READS' ? reads : null;
      if (!target) continue;
      target.set(table, new Set([...(target.get(table) ?? []), short]));
      if (e.type === 'WRITES') writtenCols.add(col.id);
    }
  }
  const tables: PackTable[] = [
    ...Array.from(writes.entries()).map(([table, cols]) => ({ table, access: 'WRITE' as const, columns: Array.from(cols) })),
    ...Array.from(reads.entries()).map(([table, cols]) => ({ table, access: 'READ' as const, columns: Array.from(cols) })),
  ];
  const chainIds = new Set(chain);
  const alsoWrites = Array.from(writtenCols).flatMap((colId) =>
    whoWrites(g, colId)
      .filter((s) => !chainIds.has(s.id))
      .map((s) => ({ symbol: s.name, file: fileOf(g, s.id), column: nodeById(g, colId)?.name ?? colId })),
  );
  const testInfo = symbols.map((s) => testsFor(g, s.id, lane));
  const keepGreen = Array.from(new Set(testInfo.flatMap((t) => t.visible.map((n) => n.name))));
  const hiddenTests = testInfo.reduce((sum, t) => sum + t.hiddenCount, 0);
  const docs = Array.from(new Set(symbols.flatMap((s) => incoming(g, s.id, 'DESCRIBES').map((e) => nodeById(g, e.src)?.name ?? ''))).values()).filter(Boolean);
  const feature = symbols.flatMap((s) => outgoing(g, s.id, 'PART_OF_FEATURE').map((e) => e.dst));
  const copyStyle = Array.from(
    new Set(
      feature
        .flatMap((f) => incoming(g, f, 'PART_OF_FEATURE').map((e) => e.src))
        .filter((id) => !chainIds.has(id))
        .map((id) => fileOf(g, id)),
    ),
  ).filter(Boolean);
  const fenceNames = tables.flatMap((t) => [t.table, ...t.columns.map((c) => `${t.table}.${c}`)]);
  return {
    endpoint: ep?.name ?? endpointId,
    edit: symbols.map((s) => ({ file: fileOf(g, s.id), symbol: s.name })),
    tables,
    alsoWrites,
    keepGreen,
    hiddenTests,
    copyStyle,
    docs,
    fence: fenceCheck(g, fenceNames),
  };
}

/** "No new tables or columns" as a check: every name must already exist in the catalog. */
export function fenceCheck(g: KgGraph, names: string[]): { name: string; exists: boolean }[] {
  const known = new Set(g.nodes.filter((n) => !n.retired && (n.type === 'Table' || n.type === 'Column')).map((n) => n.name));
  return names.map((name) => ({ name, exists: known.has(name) }));
}

export function whoWritesSql(columnId: string): string {
  return [
    'SELECT s.name, s.source',
    'FROM kg_edges w',
    "JOIN kg_edges r ON r.dst = w.src AND r.type = 'RUNS'",
    'JOIN kg_nodes s ON s.id = r.src',
    "WHERE w.type = 'WRITES'",
    `  AND w.dst = '${columnId}'`,
    '  AND w.retired_at IS NULL',
    '  AND r.retired_at IS NULL',
    '  AND s.retired_at IS NULL;',
  ].join('\n');
}

/** Render a context pack as the context.md the AWS DevOps agent commits into .pipeline/<key>/. */
export function contextPackMarkdown(pack: ContextPack, header: string): string {
  const lines: string[] = [header, 'Edit'];
  pack.edit.forEach((e) => lines.push(`  ${e.file.padEnd(40)} ${e.symbol.split('.').pop() ?? e.symbol}()`));
  lines.push('', 'Tables (DDL + cards attached)');
  pack.tables.forEach((t) => lines.push(`  ${t.table.padEnd(17)}${t.access.padEnd(7)}${t.columns.join(', ')}`));
  if (pack.alsoWrites.length) {
    lines.push('', 'Careful: also writes');
    pack.alsoWrites.forEach((a) => lines.push(`  ${a.file}  # ${a.column}`));
  }
  lines.push('', 'Keep green');
  pack.keepGreen.forEach((t) => lines.push(`  ${t}`));
  if (pack.hiddenTests > 0) lines.push(`  + ${pack.hiddenTests} hidden acceptance test(s) owned by QA  # walls`);
  if (pack.copyStyle.length) {
    lines.push('', 'Copy the style of');
    pack.copyStyle.forEach((c) => lines.push(`  ${c}`));
  }
  lines.push('', 'Fence', '  no new tables or columns');
  const ok = pack.fence.every((f) => f.exists);
  lines.push(`  all names above exist in the catalog ${ok ? '✓' : '✗'}`);
  return lines.join('\n');
}
