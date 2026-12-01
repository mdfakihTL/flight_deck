import type { KgEdgeType, KgNodeType, KgStatus } from './types';

export interface NodeTypeInfo {
  type: KgNodeType;
  plain: string;
  filledBy: string;
  /** Colour family used in the Atlas: source, code, db, ai, doc. */
  family: 'source' | 'code' | 'db' | 'ai' | 'doc';
}

export const NODE_TYPES: Record<KgNodeType, NodeTypeInfo> = {
  Project: { type: 'Project', plain: 'One product, such as the CRM', filledBy: 'Set up once', family: 'source' },
  Repo: { type: 'Repo', plain: 'One CodeCommit repo on one branch', filledBy: 'Indexer', family: 'source' },
  Component: { type: 'Component', plain: 'A deployable part: ui/ or api/', filledBy: 'Parser', family: 'code' },
  Module: { type: 'Module', plain: 'A folder or package', filledBy: 'Parser', family: 'code' },
  File: { type: 'File', plain: 'One source file', filledBy: 'Parser', family: 'code' },
  Symbol: { type: 'Symbol', plain: 'A class, method or function', filledBy: 'Parser; summary from AI', family: 'code' },
  Endpoint: { type: 'Endpoint', plain: 'An API route', filledBy: 'Route extractor', family: 'code' },
  Query: { type: 'Query', plain: 'One database call inside code', filledBy: 'sqlglot', family: 'db' },
  Table: { type: 'Table', plain: 'A database table or view', filledBy: 'Database catalog', family: 'db' },
  Column: { type: 'Column', plain: 'One column of a table', filledBy: 'Catalog; note from table card', family: 'db' },
  Test: { type: 'Test', plain: 'A test case', filledBy: 'Parser', family: 'code' },
  Feature: { type: 'Feature', plain: 'A business feature', filledBy: 'AI, proposed', family: 'ai' },
  BusinessRule: { type: 'BusinessRule', plain: 'A rule the code enforces', filledBy: 'AI, proposed', family: 'ai' },
  DocSection: { type: 'DocSection', plain: 'One section of a spec, BRD or decision', filledBy: 'Docs indexer', family: 'doc' },
};

export const NODE_TYPE_ORDER: KgNodeType[] = [
  'Project', 'Repo', 'Component', 'Module', 'File', 'Symbol', 'Endpoint', 'Query', 'Table', 'Column', 'Test', 'Feature', 'BusinessRule', 'DocSection',
];

export const EDGE_TYPES: Record<KgEdgeType, { from: string; means: string }> = {
  CONTAINS: { from: 'Project → Repo → Component → Module → File; Table → Column', means: 'Is part of' },
  DEFINES: { from: 'File → Symbol', means: 'This file declares this code' },
  CALLS: { from: 'Symbol → Symbol', means: 'This function calls that one' },
  HANDLED_BY: { from: 'Endpoint → Symbol', means: 'This route runs this method' },
  CALLS_ENDPOINT: { from: 'Symbol → Endpoint', means: 'UI code calls an API route, even across repos' },
  RUNS: { from: 'Symbol → Query', means: 'This method makes this database call' },
  READS: { from: 'Query → Column', means: 'The call reads this column' },
  WRITES: { from: 'Query → Column', means: 'The call changes this column' },
  FK_TO: { from: 'Column → Column', means: 'Declared foreign key' },
  INFERRED_LINK: { from: 'Column → Column', means: 'Looks like a foreign key but isn’t declared' },
  TESTED_BY: { from: 'Symbol → Test', means: 'This test covers this code' },
  PART_OF_FEATURE: { from: 'Symbol → Feature', means: 'This code belongs to this feature' },
  ENFORCES: { from: 'Symbol → BusinessRule', means: 'This code enforces this rule' },
  DESCRIBES: { from: 'DocSection → Symbol, Table or Feature', means: 'This spec section is about this thing' },
};

export const STATUS_INFO: Record<KgStatus, { label: string; plain: string }> = {
  fact: { label: 'fact', plain: 'Found by a parser or the database catalog. Safe to rely on.' },
  inferred: { label: 'inferred', plain: 'Worked out by a rule, with a confidence. Check before relying on it.' },
  proposed: { label: 'proposed', plain: 'Suggested by the AI, with evidence. Never a fact until a person or a check confirms it.' },
};

/** Gateway tools the Coding agent calls while it works (MCP). */
export const GATEWAY_TOOLS = [
  { id: 'get_table', plain: 'Columns, keys and the table card for one table' },
  { id: 'who_writes', plain: 'Every piece of code that writes a column' },
  { id: 'endpoint_impl', plain: 'The handler and call chain behind a route' },
  { id: 'callers_of', plain: 'Everything that calls a function' },
  { id: 'tests_for', plain: 'Tests that cover a piece of code (walls apply)' },
  { id: 'similar_feature', plain: 'A finished feature to copy the style of' },
] as const;

/** Rules every agent follows when it reads the graph. */
export const GRAPH_RULES = [
  { rule: 'Always name the project and branch.', why: 'dev unless the task says otherwise.' },
  { rule: 'Ignore retired rows.', why: 'They are history, not the current code.' },
  { rule: 'Treat proposed as a hint, never a fact.', why: 'Say “proposed” in any readback that relies on it.' },
  { rule: 'Quote IDs and the graph commit.', why: 'A readback names the IDs it used and the commit the graph was at.' },
  { rule: 'If the graph is behind, say so.', why: 'Read the branch directly for anything newer.' },
  { rule: 'Walls apply to the graph too.', why: 'Hidden acceptance tests never reach the build lane’s context pack.' },
];
