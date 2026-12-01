import { motion } from 'framer-motion';
import { ArrowDown, Copy, FileCode2, FlaskConical, PenLine, Phone, Route, Sparkles, Table2, X, type LucideIcon } from 'lucide-react';
import { TechReveal, WallNotice } from '../../../components/RoleHints';
import { whoWritesSql } from '../../../domain/graph/queries';
import { KG_IDS } from '../../../domain/graph/seed';
import type { KgGraph } from '../../../domain/graph/types';
import type { TableCard } from '../../../domain/types';
import { Badge } from '../../../ui/Badge';
import { Button, IconButton } from '../../../ui/Button';
import { Card } from '../../../ui/Card';
import { cn } from '../../../ui/cn';
import { Segmented } from '../../../ui/Controls';
import { CodeBlock } from '../../../ui/Layout';
import { askCallers, askEndpointImpl, askSimilar, askTable, askTestsFor, askWhoWrites, type Highlight, packHighlight } from './highlight';

export type QueryId = 'who_writes' | 'tests_for' | 'endpoint_impl' | 'get_table' | 'callers_of' | 'similar_feature' | 'context_pack';

interface Question {
  id: Exclude<QueryId, 'context_pack'>;
  question: string;
  icon: LucideIcon;
}

const QUESTIONS: Question[] = [
  { id: 'who_writes', question: 'What else writes lead_activities.due_at?', icon: PenLine },
  { id: 'tests_for', question: 'Which tests cover LeadReminderService.schedule?', icon: FlaskConical },
  { id: 'endpoint_impl', question: 'What runs behind POST /leads/{id}/reminders?', icon: Route },
  { id: 'get_table', question: 'What does lead_activities hold?', icon: Table2 },
  { id: 'callers_of', question: 'Who calls ActivityService.log?', icon: Phone },
  { id: 'similar_feature', question: 'Which finished code is like reminders?', icon: Copy },
];

const ACTIVITY_LOG = 'crm:dev:symbol:ActivityService.log';

export function highlightFor(graph: KgGraph, q: QueryId, lane: 'build' | 'test'): Highlight {
  switch (q) {
    case 'who_writes':
      return askWhoWrites(graph, KG_IDS.dueAt, KG_IDS.schedule).highlight;
    case 'tests_for':
      return askTestsFor(graph, KG_IDS.schedule, lane).highlight;
    case 'endpoint_impl':
      return askEndpointImpl(graph, KG_IDS.remindersEndpoint).highlight;
    case 'get_table':
      return askTable(graph, KG_IDS.activitiesTable).highlight;
    case 'callers_of':
      return askCallers(graph, ACTIVITY_LOG).highlight;
    case 'similar_feature':
      return askSimilar(graph, KG_IDS.schedule).highlight;
    case 'context_pack':
      return packHighlight(graph, KG_IDS.remindersEndpoint);
    default:
      return { nodes: new Set(), edges: new Set(), risk: new Set() };
  }
}

export interface AskGraphProps {
  graph: KgGraph;
  active: QueryId | null;
  lane: 'build' | 'test';
  freshness: string;
  tableCards: TableCard[];
  onAsk: (q: QueryId) => void;
  onLane: (lane: 'build' | 'test') => void;
  onClear: () => void;
  onOpenPack: () => void;
  /** Close the panel; the map then takes its space. */
  onHide: () => void;
}

function Answer({ graph, q, lane, onLane, tableCards }: { graph: KgGraph; q: Exclude<QueryId, 'context_pack'>; lane: 'build' | 'test'; onLane: (l: 'build' | 'test') => void; tableCards: TableCard[] }) {
  if (q === 'who_writes') {
    const a = askWhoWrites(graph, KG_IDS.dueAt, KG_IDS.schedule);
    return (
      <div className="space-y-2">
        <p>
          {a.writers.length} pieces of code write <span className="font-mono">{a.column}</span>:
        </p>
        <ul className="space-y-1">
          {a.writers.map((w) => (
            <li key={w.name} className="rounded-lg bg-surface-2 px-2 py-1">
              <span className="font-mono text-[12.5px] text-ink">{w.name}</span>
              <span className="block text-[11.5px] text-muted">{w.file}</span>
            </li>
          ))}
        </ul>
        <WallNotice compact reason="Careful: ActivityImportJob also writes this column. The Coding agent on CRM-231 sees this line in its context.md and keeps due_at in UTC." />
        <TechReveal label="Show the gateway’s SQL">
          <CodeBlock code={whoWritesSql(KG_IDS.dueAt)} title="who_writes → kg_edges / kg_nodes" />
        </TechReveal>
      </div>
    );
  }
  if (q === 'tests_for') {
    const a = askTestsFor(graph, KG_IDS.schedule, lane);
    return (
      <div className="space-y-2">
        <Segmented
          size="sm"
          label="Whose view"
          value={lane}
          onChange={onLane}
          options={[
            { value: 'build', label: 'Build lane (Coding agent)' },
            { value: 'test', label: 'Test lane (QA)' },
          ]}
        />
        <ul className="space-y-1">
          {a.visible.map((t) => (
            <li key={t.id} className="flex items-center gap-2 rounded-lg bg-surface-2 px-2 py-1">
              <span className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-ink">{t.name}</span>
              <Badge tone={t.props.suite === 'acceptance' ? 'memory' : 'neutral'}>{String(t.props.suite ?? 'test')}</Badge>
            </li>
          ))}
        </ul>
        {a.hiddenCount > 0 ? (
          <WallNotice compact reason={`${a.hiddenCount} acceptance test is hidden from the build lane. QA owns it in tests/acceptance/, so code can’t be written just to pass it.`} />
        ) : (
          <p className="text-[12.5px] text-muted">QA sees every test, including the hidden acceptance ones written from the BRD before any code.</p>
        )}
      </div>
    );
  }
  if (q === 'endpoint_impl') {
    const a = askEndpointImpl(graph, KG_IDS.remindersEndpoint);
    return (
      <div className="space-y-2">
        <ol className="space-y-0.5">
          {a.chain.map((c, i) => (
            <li key={c}>
              <span className="block rounded-lg bg-surface-2 px-2 py-1 font-mono text-[12.5px] text-ink">{c}</span>
              {i < a.chain.length - 1 && <ArrowDown size={13} className="mx-auto my-0.5 text-faint" aria-hidden="true" />}
            </li>
          ))}
        </ol>
        <p>
          Touches the tables <span className="font-mono">{a.tables.join(' and ')}</span>. All facts from parsers; nothing guessed.
        </p>
      </div>
    );
  }
  if (q === 'get_table') {
    const a = askTable(graph, KG_IDS.activitiesTable);
    const card = tableCards.find((c) => c.table === 'lead_activities');
    return (
      <div className="space-y-2">
        {card && <p>{card.meaning}</p>}
        <ul className="space-y-1">
          {a.columns.map((c) => {
            const short = c.name.split('.')[1] ?? c.name;
            const note = card?.columns.find((x) => x.name === short)?.note ?? (typeof c.props.card_note === 'string' ? c.props.card_note : undefined);
            return (
              <li key={c.id} className="rounded-lg bg-surface-2 px-2 py-1">
                <span className="font-mono text-[12.5px] text-ink">{short}</span> <span className="text-[11.5px] text-muted">{String(c.props.data_type ?? '')}</span>
                {note && <span className="block text-[12px] text-ink-2">{note}</span>}
              </li>
            );
          })}
        </ul>
        <p className="text-[12.5px] text-muted">lead_id → leads.id is a declared foreign key. Notes come from the table card a tech lead approved.</p>
      </div>
    );
  }
  if (q === 'callers_of') {
    const a = askCallers(graph, ACTIVITY_LOG);
    return (
      <div className="space-y-2">
        <ul className="space-y-1">
          {a.callers.map((c) => (
            <li key={c.id} className="rounded-lg bg-surface-2 px-2 py-1 font-mono text-[12.5px] text-ink">
              {c.name}
            </li>
          ))}
        </ul>
        <p>Change ActivityService.log and both of these change with it. The table card says every write goes through it.</p>
      </div>
    );
  }
  const a = askSimilar(graph, KG_IDS.schedule);
  return (
    <div className="space-y-2">
      {a.similar.map((s) => (
        <div key={s.name} className="rounded-lg bg-surface-2 px-2 py-1">
          <span className="font-mono text-[12.5px] text-ink">{s.name}</span>
          <span className="block text-[11.5px] text-muted">{s.file}</span>
        </div>
      ))}
      <p className="flex flex-wrap items-center gap-1.5">
        <Badge tone="memory" icon={<Sparkles size={11} />}>
          proposed
        </Badge>
        Linked through the feature “{a.feature?.name}”, suggested by AI with evidence. A hint to copy the style, not a fact.
      </p>
    </div>
  );
}

export function AskGraph({ graph, active, lane, freshness, tableCards, onAsk, onLane, onClear, onOpenPack, onHide }: AskGraphProps) {
  const current = QUESTIONS.find((x) => x.id === active);
  return (
    <Card padded={false} className="overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="font-display text-[16px] font-bold text-ink">Ask the graph</div>
          <div className="text-[12.5px] text-muted">The same questions agents ask through the memory gateway.</div>
        </div>
        <Button size="sm" variant="ghost" onClick={onHide} aria-label="Hide Ask the graph: the map takes the space">
          Hide
        </Button>
      </div>
      <div className="p-3">
        <button
          type="button"
          onClick={() => {
            onAsk('context_pack');
            onOpenPack();
          }}
          className={cn('mb-2 flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors', active === 'context_pack' ? 'border-accent bg-accent-soft' : 'border-line-2 bg-[linear-gradient(135deg,var(--accent-soft),transparent)] hover:border-accent')}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink">
            <FileCode2 size={18} />
          </span>
          <span className="min-w-0">
            <span className="block text-[14px] font-bold text-ink">Build the context pack for CRM-231</span>
            <span className="block text-[12px] text-muted">What the Coding agent gets before it writes a line</span>
          </span>
        </button>
        <ul className="space-y-1">
          {QUESTIONS.map((x) => {
            const I = x.icon;
            const on = active === x.id;
            return (
              <li key={x.id}>
                <button type="button" onClick={() => onAsk(x.id)} aria-pressed={on} className={cn('flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors', on ? 'bg-accent-soft' : 'hover:bg-surface-2')}>
                  <I size={15} className={on ? 'text-accent' : 'text-muted'} aria-hidden="true" />
                  <span className="min-w-0 flex-1 text-[13px] font-semibold text-ink-2">{x.question}</span>
                  <span className="hidden font-mono text-[10.5px] text-faint sm:inline">{x.id}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {current && (
          <motion.div key={current.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 rounded-xl border border-line bg-surface p-3 text-[13px] text-ink-2">
            <div className="mb-2 flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] font-bold text-accent">{current.id}()</div>
                <div className="text-[13.5px] font-bold text-ink">{current.question}</div>
              </div>
              <IconButton size="sm" label="Clear the highlight" onClick={onClear}>
                <X size={14} />
              </IconButton>
            </div>
            <Answer graph={graph} q={current.id} lane={lane} onLane={onLane} tableCards={tableCards} />
            <div className="mt-3 border-t border-line pt-2 font-mono text-[11px] text-faint">{freshness}</div>
          </motion.div>
        )}
      </div>
    </Card>
  );
}
