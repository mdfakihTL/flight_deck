/** Project knowledge graph (architecture of 30 Nov 2026): 14 node types, 14 edge types, 3 statuses. */

export type KgNodeType =
  | 'Project'
  | 'Repo'
  | 'Component'
  | 'Module'
  | 'File'
  | 'Symbol'
  | 'Endpoint'
  | 'Query'
  | 'Table'
  | 'Column'
  | 'Test'
  | 'Feature'
  | 'BusinessRule'
  | 'DocSection';

export type KgEdgeType =
  | 'CONTAINS'
  | 'DEFINES'
  | 'CALLS'
  | 'HANDLED_BY'
  | 'CALLS_ENDPOINT'
  | 'RUNS'
  | 'READS'
  | 'WRITES'
  | 'FK_TO'
  | 'INFERRED_LINK'
  | 'TESTED_BY'
  | 'PART_OF_FEATURE'
  | 'ENFORCES'
  | 'DESCRIBES';

/** fact: parser or catalog. inferred: a rule, with confidence. proposed: AI, with evidence, until checked. */
export type KgStatus = 'fact' | 'inferred' | 'proposed';

export type KgProps = Record<string, string | number | boolean>;

export interface KgNode {
  /** <project>:<branch>:<type>:<qualified name> */
  id: string;
  type: KgNodeType;
  name: string;
  project: string;
  branch: string;
  status: KgStatus;
  /** file:line, table, doc@version */
  source: string;
  commit?: string;
  props: KgProps;
  retired?: boolean;
}

export interface KgEdge {
  src: string;
  type: KgEdgeType;
  dst: string;
  status: KgStatus;
  confidence?: number;
}

export interface KgGraph {
  nodes: KgNode[];
  edges: KgEdge[];
}

export type SyncStatus = 'synced' | 'behind' | 'indexing' | 'failing' | 'failed';

export interface RepoSync {
  repo: string;
  branch: 'dev' | 'uat' | 'master';
  latest: string;
  indexed: string;
  status: SyncStatus;
  lastRun: number;
  nodes: number;
  edges: number;
}
