import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { WallNotice } from '../../../components/RoleHints';
import { EDGE_TYPES, NODE_TYPES, STATUS_INFO } from '../../../domain/graph/meta';
import { incoming, isHiddenTest, nodeById, outgoing } from '../../../domain/graph/queries';
import type { KgEdge, KgGraph } from '../../../domain/graph/types';
import { useExpert } from '../../../store/hooks';
import { Badge } from '../../../ui/Badge';
import { IconButton } from '../../../ui/Button';
import { Card } from '../../../ui/Card';
import { FAMILY_COLOR, FAMILY_LABEL, familyOf, shortLabel, TYPE_ICON } from './nodeStyle';

const STATUS_TONE = { fact: 'good', inferred: 'warn', proposed: 'memory' } as const;

function EdgeRow({ graph, e, dir, onSelect }: { graph: KgGraph; e: KgEdge; dir: 'in' | 'out'; onSelect: (id: string) => void }) {
  const otherId = dir === 'out' ? e.dst : e.src;
  const other = nodeById(graph, otherId);
  if (!other) return null;
  return (
    <li>
      <button type="button" onClick={() => onSelect(otherId)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left hover:bg-surface-2">
        {dir === 'out' ? <ArrowRight size={12} className="shrink-0 text-faint" /> : <ArrowLeft size={12} className="shrink-0 text-faint" />}
        <span className="shrink-0 font-mono text-[10.5px] font-bold text-muted">{e.type}</span>
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink">{shortLabel(other)}</span>
        {e.status !== 'fact' && <Badge tone={STATUS_TONE[e.status]}>{e.status}{e.confidence !== undefined ? ` ${Math.round(e.confidence * 100)}%` : ''}</Badge>}
      </button>
    </li>
  );
}

export function NodeDetails({ graph, id, walled, onSelect, onClose }: { graph: KgGraph; id: string; walled: boolean; onSelect: (id: string) => void; onClose: () => void }) {
  const expert = useExpert();
  const node = nodeById(graph, id);
  if (!node) return null;
  const I = TYPE_ICON[node.type];
  const family = familyOf(node.type);
  const hidden = walled && isHiddenTest(node);
  const outs = outgoing(graph, id);
  const ins = incoming(graph, id);
  const props = Object.entries(node.props);
  return (
    <Card padded={false} className="overflow-hidden" accent={FAMILY_COLOR[family]}>
      <div className="flex items-start gap-3 px-4 pt-3 pb-2">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${FAMILY_COLOR[family]} 16%, transparent)`, color: FAMILY_COLOR[family] }}>
          <I size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-muted">
            {node.type} · {FAMILY_LABEL[family]}
          </div>
          <div className="wrap-break-word font-display text-[16px] font-bold leading-tight text-ink">{hidden ? 'Hidden acceptance test' : node.name}</div>
        </div>
        <IconButton size="sm" label="Close details" onClick={onClose}>
          <X size={14} />
        </IconButton>
      </div>
      <div className="space-y-3 px-4 pb-4 text-[13px] text-ink-2">
        {hidden ? (
          <WallNotice reason="Builders never see the hidden acceptance tests, or code could be written just to pass them. Switch to QA to read it." />
        ) : (
          <>
            <p>{NODE_TYPES[node.type].plain}. Filled by: {NODE_TYPES[node.type].filledBy}.</p>
            {typeof node.props.summary === 'string' && <p className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-ink">“{node.props.summary}” <span className="text-[11.5px] text-muted">(summary from AI, proposed)</span></p>}
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={STATUS_TONE[node.status]}>{STATUS_INFO[node.status].label}</Badge>
              <span className="text-[12.5px] text-muted">{STATUS_INFO[node.status].plain}</span>
            </div>
            <dl className="grid grid-cols-[86px_minmax(0,1fr)] gap-x-2 gap-y-1 text-[12.5px]">
              <dt className="text-muted">Source</dt>
              <dd className="break-all font-mono text-ink">{node.source}</dd>
              <dt className="text-muted">Project</dt>
              <dd className="font-mono text-ink">
                {node.project} @ {node.branch}
              </dd>
              {node.commit && (
                <>
                  <dt className="text-muted">Commit</dt>
                  <dd className="font-mono text-ink">{node.commit}</dd>
                </>
              )}
              {props
                .filter(([k]) => k !== 'summary')
                .map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="truncate text-muted">{k}</dt>
                    <dd className="wrap-break-word text-ink">{String(v)}</dd>
                  </div>
                ))}
            </dl>
            {expert && (
              <div className="rounded-lg border border-line bg-surface-2 px-2.5 py-1.5">
                <div className="text-[11px] font-semibold text-muted">ID (&lt;project&gt;:&lt;branch&gt;:&lt;type&gt;:&lt;qualified name&gt;)</div>
                <div className="break-all font-mono text-[12px] text-ink">{node.id}</div>
              </div>
            )}
          </>
        )}
        {!hidden && (outs.length > 0 || ins.length > 0) && (
          <div>
            <div className="mb-1 text-[11.5px] font-bold uppercase tracking-[0.08em] text-faint">Links ({outs.length + ins.length})</div>
            <ul className="max-h-56 space-y-0.5 overflow-y-auto">
              {outs.map((e) => (
                <EdgeRow key={`o-${e.type}-${e.dst}`} graph={graph} e={e} dir="out" onSelect={onSelect} />
              ))}
              {ins.map((e) => (
                <EdgeRow key={`i-${e.type}-${e.src}`} graph={graph} e={e} dir="in" onSelect={onSelect} />
              ))}
            </ul>
            <p className="mt-1 text-[11.5px] text-muted">
              {Array.from(new Set([...outs, ...ins].map((e) => e.type)))
                .map((t) => `${t}: ${EDGE_TYPES[t].means.toLowerCase()}`)
                .join(' · ')}
            </p>
          </div>
        )}
      </div>
    </Card>
  );
}
