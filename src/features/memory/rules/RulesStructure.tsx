import { ChevronDown, CircleCheck, Fingerprint, Layers } from 'lucide-react';
import type { ReactNode } from 'react';
import { TechReveal } from '../../../components/RoleHints';
import { EDGE_TYPES, GRAPH_RULES, NODE_TYPE_ORDER, NODE_TYPES, STATUS_INFO } from '../../../domain/graph/meta';
import type { KgEdgeType, KgStatus } from '../../../domain/graph/types';
import { useExpert } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { AgentAvatar } from '../../../ui/Avatar';
import { Badge } from '../../../ui/Badge';
import { Card, CardHeader } from '../../../ui/Card';
import { CodeBlock } from '../../../ui/Layout';
import { FAMILY_COLOR, familyOf } from '../atlas/nodeStyle';

const ID_FORMAT = `<project>:<branch>:<type>:<qualified name>

crm:dev:symbol:LeadReminderService.schedule
crm:dev:endpoint:POST /leads/{id}/reminders
crm:dev:column:lead_activities.due_at
crm:dev:docsection:CRM-231-spec@v3#2`;

const DDL = `CREATE TABLE kg_nodes (
  id            text PRIMARY KEY,
  project       text NOT NULL,
  branch        text NOT NULL,
  type          text NOT NULL,   -- Symbol, Column, …
  name          text NOT NULL,
  props         jsonb NOT NULL DEFAULT '{}',
  status        text NOT NULL,   -- fact | inferred | proposed
  source        text,            -- file:line, table, doc@version
  commit_sha    text,
  extractor_ver text,
  first_seen    timestamptz DEFAULT now(),
  last_seen     timestamptz DEFAULT now(),
  retired_at    timestamptz
);

CREATE TABLE kg_edges (
  src        text REFERENCES kg_nodes(id),
  type       text NOT NULL,      -- CALLS, WRITES, …
  dst        text REFERENCES kg_nodes(id),
  props      jsonb NOT NULL DEFAULT '{}',
  status     text NOT NULL,
  source     text,
  commit_sha text,
  retired_at timestamptz,
  PRIMARY KEY (src, type, dst)
);
CREATE INDEX ON kg_edges (dst, type);
CREATE INDEX ON kg_nodes (project, branch, type, name);`;

const EDGE_STATUS: Record<KgEdgeType, string> = {
  CONTAINS: 'fact',
  DEFINES: 'fact',
  CALLS: 'fact',
  HANDLED_BY: 'fact',
  CALLS_ENDPOINT: 'fact',
  RUNS: 'fact',
  READS: 'fact, or inferred if partly known',
  WRITES: 'fact, or inferred if partly known',
  FK_TO: 'fact',
  INFERRED_LINK: 'inferred, with confidence',
  TESTED_BY: 'fact',
  PART_OF_FEATURE: 'proposed',
  ENFORCES: 'proposed',
  DESCRIBES: 'fact',
};

const ASKS: { agent: string; asks: string; uses: string }[] = [
  { agent: 'intake', asks: 'Does this feature already exist? Has it been asked for before?', uses: 'Feature, DocSection, DESCRIBES' },
  { agent: 'requirements', asks: 'Which projects and repos does this touch, and how are they linked?', uses: 'Project, Repo, Component, CALLS_ENDPOINT, shared Tables' },
  { agent: 'uxui', asks: 'Which screens and components already exist, and what do they show?', uses: 'Component, File, Endpoint, Feature' },
  { agent: 'specs', asks: 'Which tables and columns exist? Does this stay inside the fence?', uses: 'Table, Column, FK_TO, INFERRED_LINK, table cards, Endpoint' },
  { agent: 'coding', asks: 'What do I edit, what else writes these columns, which tests must pass?', uses: 'Symbol, CALLS, RUNS, WRITES, READS, TESTED_BY, DocSection' },
  { agent: 'testing', asks: 'Which tests cover the changed code? Which endpoints need a smoke test?', uses: 'TESTED_BY, HANDLED_BY, Endpoint' },
  { agent: 'devops', asks: 'Is the graph current for this branch? Which component has a Dockerfile?', uses: 'Repo, Component, sync_state' },
];

const STATUS_TONE: Record<KgStatus, 'good' | 'warn' | 'memory'> = { fact: 'good', inferred: 'warn', proposed: 'memory' };

function Fold({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-2xl border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-display text-[15px] font-bold text-ink">
        {title}
        <ChevronDown size={16} className="ml-auto text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="overflow-x-auto border-t border-line px-4 py-3">{children}</div>
    </details>
  );
}

function AgentCell({ id }: { id: string }) {
  const agent = useStore((s) => s.sim.agents.find((a) => a.id === id));
  if (!agent) return <span>{id}</span>;
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <AgentAvatar agent={agent} size="xs" />
      <span className="font-semibold text-ink">{agent.name}</span>
    </span>
  );
}

/** The shared language every agent reads: rules, ID format, statuses, node and edge types. */
export function RulesStructure() {
  const expert = useExpert();
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader icon={<CircleCheck size={18} />} title="Rules every agent follows" subtitle="Enforced by the memory gateway, not left to the model." />
          <ol className="space-y-2.5">
            {GRAPH_RULES.map((r, i) => (
              <li key={r.rule} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-[12px] font-bold text-ink">{i + 1}</span>
                <span className="text-[13.5px]">
                  <span className="font-semibold text-ink">{r.rule}</span> <span className="text-muted">{r.why}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
        <Card>
          <CardHeader icon={<Fingerprint size={18} />} title="One ID format, everywhere" subtitle="The same thing always gets the same ID, so a merge updates the row instead of adding a duplicate." />
          <CodeBlock code={ID_FORMAT} title="kg_nodes.id" />
          <div className="mt-3 space-y-1.5">
            {(Object.keys(STATUS_INFO) as KgStatus[]).map((s) => (
              <div key={s} className="flex items-start gap-2 text-[13px]">
                <Badge tone={STATUS_TONE[s]}>{STATUS_INFO[s].label}</Badge>
                <span className="text-ink-2">{STATUS_INFO[s].plain}</span>
              </div>
            ))}
            <p className="text-[12.5px] text-muted">A row that no longer exists in the code gets retired_at set. Retired rows are history; agents ignore them.</p>
          </div>
        </Card>
      </div>
      <Fold title="What each agent asks the graph" open>
        <table className="w-full min-w-160 text-left text-[13px]">
          <thead>
            <tr className="border-b border-line text-[11.5px] font-bold uppercase tracking-[0.08em] text-faint">
              <th className="py-2 pr-3">Agent</th>
              <th className="py-2 pr-3">What it asks</th>
              <th className="py-2">Node and edge types it uses</th>
            </tr>
          </thead>
          <tbody>
            {ASKS.map((a) => (
              <tr key={a.agent} className="border-b border-line last:border-0">
                <td className="py-2 pr-3 align-top">
                  <AgentCell id={a.agent} />
                </td>
                <td className="py-2 pr-3 align-top text-ink-2">{a.asks}</td>
                <td className="py-2 align-top font-mono text-[12px] text-muted">{a.uses}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Fold>
      <Fold title="14 kinds of node" open={expert}>
        <table className="w-full min-w-160 text-left text-[13px]">
          <thead>
            <tr className="border-b border-line text-[11.5px] font-bold uppercase tracking-[0.08em] text-faint">
              <th className="py-2 pr-3">Node type</th>
              <th className="py-2 pr-3">What it is</th>
              <th className="py-2">Filled by</th>
            </tr>
          </thead>
          <tbody>
            {NODE_TYPE_ORDER.map((t) => (
              <tr key={t} className="border-b border-line last:border-0">
                <td className="py-2 pr-3 font-semibold whitespace-nowrap text-ink">
                  <span className="mr-2 inline-block h-2 w-2 rounded-full align-middle" style={{ background: FAMILY_COLOR[familyOf(t)] }} aria-hidden="true" />
                  {t}
                </td>
                <td className="py-2 pr-3 text-ink-2">{NODE_TYPES[t].plain}</td>
                <td className="py-2 text-muted">{NODE_TYPES[t].filledBy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Fold>
      <Fold title="14 kinds of link" open={expert}>
        <table className="w-full min-w-160 text-left text-[13px]">
          <thead>
            <tr className="border-b border-line text-[11.5px] font-bold uppercase tracking-[0.08em] text-faint">
              <th className="py-2 pr-3">Edge type</th>
              <th className="py-2 pr-3">From → to</th>
              <th className="py-2 pr-3">Means</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {(Object.keys(EDGE_TYPES) as KgEdgeType[]).map((t) => (
              <tr key={t} className="border-b border-line last:border-0">
                <td className="py-2 pr-3 font-mono text-[12px] font-bold whitespace-nowrap text-ink">{t}</td>
                <td className="py-2 pr-3 text-ink-2">{EDGE_TYPES[t].from}</td>
                <td className="py-2 pr-3 text-ink-2">{EDGE_TYPES[t].means}</td>
                <td className="py-2 text-muted">{EDGE_STATUS[t]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Fold>
      <Card>
        <CardHeader icon={<Layers size={18} />} title="Two tables in PostgreSQL" subtitle="kg_nodes and kg_edges, next to sync state, jobs and search, in one database with backups on. Neo4j or Neptune later only if graph queries get slow; IDs and types stay the same." />
        <TechReveal label="Show the table definitions">
          <CodeBlock code={DDL} title="schema.sql" maxHeight={420} />
        </TechReveal>
      </Card>
    </div>
  );
}
