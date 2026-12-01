import {
  Boxes, Braces, Columns3, DatabaseZap, FileCode2, FileText, FlaskConical, Folder, FolderKanban, GitBranch, Route, Scale, Sparkles, Table2,
  type LucideIcon,
} from 'lucide-react';
import { NODE_TYPES } from '../../../domain/graph/meta';
import type { KgNode, KgNodeType, KgStatus } from '../../../domain/graph/types';

export type Family = 'source' | 'code' | 'db' | 'ai' | 'doc';

export const FAMILY_ORDER: Family[] = ['code', 'db', 'ai', 'doc', 'source'];

export const FAMILY_COLOR: Record<Family, string> = {
  code: 'var(--business)',
  db: 'var(--test)',
  ai: 'var(--memory)',
  doc: 'var(--platform)',
  source: 'var(--faint)',
};

export const FAMILY_LABEL: Record<Family, string> = {
  code: 'Code',
  db: 'Database',
  ai: 'AI meaning',
  doc: 'Documents',
  source: 'Projects & repos',
};

export const FAMILY_HINT: Record<Family, string> = {
  code: 'Files, functions, routes and tests, found by parsers.',
  db: 'Tables, columns and the queries that touch them, from the catalog and SQL parser.',
  ai: 'Features and business rules suggested by AI, with evidence. Proposed until checked.',
  doc: 'Sections of specs and BRDs, linked by exact key or name.',
  source: 'Each product and its CodeCommit repo on one branch.',
};

export function familyOf(type: KgNodeType): Family {
  return NODE_TYPES[type].family;
}

export const TYPE_ICON: Record<KgNodeType, LucideIcon> = {
  Project: FolderKanban,
  Repo: GitBranch,
  Component: Boxes,
  Module: Folder,
  File: FileCode2,
  Symbol: Braces,
  Endpoint: Route,
  Query: DatabaseZap,
  Table: Table2,
  Column: Columns3,
  Test: FlaskConical,
  Feature: Sparkles,
  BusinessRule: Scale,
  DocSection: FileText,
};

/** Stroke pattern by status: fact solid, inferred dashed, proposed dotted (never colour alone). */
export const STATUS_DASH: Record<KgStatus, string | undefined> = {
  fact: undefined,
  inferred: '5 3',
  proposed: '1.5 3.5',
};

/** Types whose names are shown on the map without hovering. */
export const ALWAYS_LABELLED: ReadonlySet<KgNodeType> = new Set<KgNodeType>(['Project', 'Endpoint', 'Table', 'Feature', 'BusinessRule', 'Symbol', 'DocSection', 'Test']);

/** A short label for the map; the full name lives in the details panel. */
export function shortLabel(n: Pick<KgNode, 'type' | 'name'>): string {
  const name = n.name;
  switch (n.type) {
    case 'Column':
      return name.split('.').slice(1).join('.') || name;
    case 'File':
      return name.split('/').pop() ?? name;
    case 'Symbol': {
      const parts = name.split('.');
      return parts.length > 1 ? `${parts[parts.length - 2]}.${parts[parts.length - 1]}()` : name;
    }
    case 'Query':
      return `query ${name.split('#')[1] ?? ''}`.trim();
    case 'Repo':
      return name.replace('@', ' @ ');
    case 'Test':
      return name.length > 26 ? `${name.slice(0, 24)}…` : name;
    default:
      return name.length > 30 ? `${name.slice(0, 28)}…` : name;
  }
}
