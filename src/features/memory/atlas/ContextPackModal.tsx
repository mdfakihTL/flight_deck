import { AlertTriangle, CheckCircle2, FileCode2, FlaskConical, Palette, ShieldCheck, Table2, XCircle } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { WallNotice } from '../../../components/RoleHints';
import { contextPack, contextPackMarkdown } from '../../../domain/graph/queries';
import { KG_IDS } from '../../../domain/graph/seed';
import type { KgGraph } from '../../../domain/graph/types';
import { Badge } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { CodeBlock } from '../../../ui/Layout';
import { Modal } from '../../../ui/Modal';

function Block({ icon, title, children, tone }: { icon: ReactNode; title: string; children: ReactNode; tone?: 'warn' }) {
  return (
    <div className={tone === 'warn' ? 'rounded-xl border border-[color-mix(in_srgb,var(--wall)_45%,transparent)] bg-[color-mix(in_srgb,var(--wall)_6%,var(--surface))] p-3' : 'rounded-xl border border-line bg-surface-2 p-3'}>
      <div className="mb-1.5 flex items-center gap-2 text-[13px] font-bold text-ink">
        {icon}
        {title}
      </div>
      {children}
    </div>
  );
}

export function ContextPackModal({ open, onClose, graph, header }: { open: boolean; onClose: () => void; graph: KgGraph; header: string }) {
  const pack = useMemo(() => contextPack(graph, KG_IDS.remindersEndpoint, 'build'), [graph]);
  const md = useMemo(() => contextPackMarkdown(pack, header), [pack, header]);
  const fenceOk = pack.fence.every((f) => f.exists);
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      icon={<FileCode2 size={20} className="text-accent" />}
      title="The context pack for CRM-231"
      subtitle="Built from the graph: start at the endpoint the spec names and walk two steps out. The AWS DevOps agent commits it into the story branch."
      footer={
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <Block icon={<FileCode2 size={15} className="text-business" />} title="Edit">
            <ul className="space-y-1 text-[13px]">
              {pack.edit.map((e) => (
                <li key={e.symbol} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-mono text-[12.5px] text-ink">{e.symbol}</span>
                  <span className="truncate text-[12px] text-muted">{e.file}</span>
                </li>
              ))}
            </ul>
          </Block>
          <Block icon={<Table2 size={15} className="text-test" />} title="Tables (DDL + table cards attached)">
            <ul className="space-y-1 text-[13px]">
              {pack.tables.map((t) => (
                <li key={`${t.table}-${t.access}`} className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-ink">{t.table}</span>
                  <Badge tone={t.access === 'WRITE' ? 'warn' : 'neutral'}>{t.access === 'WRITE' ? 'Writes' : 'Reads'}</Badge>
                  <span className="text-[12px] text-muted">{t.columns.join(', ')}</span>
                </li>
              ))}
            </ul>
          </Block>
          {pack.alsoWrites.length > 0 && (
            <Block tone="warn" icon={<AlertTriangle size={15} className="text-wall" />} title="Careful: other code writes the same columns">
              <ul className="space-y-1 text-[13px] text-ink-2">
                {pack.alsoWrites.map((a) => (
                  <li key={`${a.symbol}-${a.column}`}>
                    <span className="font-mono text-ink">{a.symbol}</span> also writes <span className="font-mono">{a.column}</span> <span className="text-muted">({a.file})</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[12.5px] text-muted">This is the blast radius. The agent keeps due_at in UTC so the nightly import still works.</p>
            </Block>
          )}
          <Block icon={<FlaskConical size={15} className="text-test" />} title="Keep green">
            <ul className="mb-2 space-y-1 font-mono text-[12.5px] text-ink">
              {pack.keepGreen.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            {pack.hiddenTests > 0 && <WallNotice compact reason={`+${pack.hiddenTests} acceptance test owned by QA is not in this pack. Walls apply to the graph too.`} />}
          </Block>
          {pack.copyStyle.length > 0 && (
            <Block icon={<Palette size={15} className="text-memory" />} title="Copy the style of">
              <div className="font-mono text-[12.5px] text-ink">{pack.copyStyle.join(', ')}</div>
              <div className="mt-1 text-[12px] text-muted">Found through a proposed feature link: a hint, not a fact.</div>
            </Block>
          )}
          <Block icon={<ShieldCheck size={15} className="text-good" />} title="Fence: no new tables or columns">
            <ul className="grid gap-1 sm:grid-cols-2">
              {pack.fence.map((f) => (
                <li key={f.name} className="flex items-center gap-1.5 text-[12.5px]">
                  {f.exists ? <CheckCircle2 size={13} className="text-good" aria-label="exists" /> : <XCircle size={13} className="text-bad" aria-label="missing" />}
                  <span className="truncate font-mono text-ink-2">{f.name}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2 text-[12.5px] font-semibold text-ink">{fenceOk ? 'Every name exists in the catalog ✓' : 'Something is missing: Needs architect'}</div>
          </Block>
        </div>
        <div>
          <CodeBlock code={md} title=".pipeline/CRM-231/context.md" maxHeight={620} />
          <p className="mt-2 text-[12.5px] text-muted">The developer’s own AI assistant loads this on checkout. It leaves the branch in a hygiene commit before the pull request to dev; the case file keeps it.</p>
        </div>
      </div>
    </Modal>
  );
}
