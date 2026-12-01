import { BookMarked, Network } from 'lucide-react';
import { TechReveal, WallNotice } from '../../../components/RoleHints';
import { GATEWAY_TOOLS, GRAPH_RULES } from '../../../domain/graph/meta';
import type { Agent } from '../../../domain/types';
import { Card, CardHeader } from '../../../ui/Card';
import { wallHiddenFor } from '../crewHelpers';

/** What the agent knows (its context pack) and what it will never see (walls). */
export function KnowledgeTab({ agent }: { agent: Agent }) {
  const hidden = wallHiddenFor(agent);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader icon={<BookMarked size={18} />} eyebrow="Its context pack" title="Exactly what it needs, and only that" subtitle="Each job gets a pack sized to the job, built from the project graph and documents. Every fact carries a source and a date." />
        <ul className="grid gap-2 sm:grid-cols-2">
          {agent.contextPack.map((c) => (
            <li key={c} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2 text-[13px] font-semibold text-ink-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-memory" aria-hidden="true" />
              {c}
            </li>
          ))}
        </ul>
        <TechReveal className="mt-4">
          <div className="rounded-xl bg-surface-2 p-3">
            <div className="mb-2 text-[12px] font-bold uppercase tracking-widest text-faint">Live lookups through the memory gateway (MCP)</div>
            <ul className="space-y-1 text-[12.5px]">
              {GATEWAY_TOOLS.map((t) => (
                <li key={t.id}>
                  <code className="font-mono font-semibold text-ink">{t.id}</code> <span className="text-muted">· {t.plain}</span>
                </li>
              ))}
            </ul>
          </div>
        </TechReveal>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader eyebrow="Walls" title="What it will never see" subtitle="Hidden on purpose, so building and checking stay independent." />
          <div className="space-y-2">
            {hidden.map((h) => (
              <WallNotice key={h} reason={h} compact />
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader icon={<Network size={18} />} eyebrow="Rules" title="How it reads the graph" />
          <ul className="space-y-2">
            {GRAPH_RULES.map((r) => (
              <li key={r.rule} className="text-[13px]">
                <span className="font-semibold text-ink">{r.rule}</span> <span className="text-muted">{r.why}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
