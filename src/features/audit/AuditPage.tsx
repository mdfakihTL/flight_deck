import { Lock, ScrollText } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { EV } from '../../domain/missions';
import { NeedRole, WallNotice } from '../../components/RoleHints';
import { useActions, useCan, useExpert, useNames, usePlain } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState, PageHeader } from '../../ui/Layout';
import { AuditFilters } from './AuditFilters';
import { AuditRow, auditGrid } from './AuditRow';
import { AuditStats } from './AuditStats';
import { auditCounts, auditToCsv, EMPTY_FILTER, filterAudit, requestKeyIndex, type AuditFilter } from './auditUtils';

const PAGE = 40;

function downloadCsv(csv: string, filename: string): boolean {
  try {
    const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

function Header() {
  const expert = useExpert();
  return (
    <div className={`hidden border-b border-line bg-surface-2/70 px-4 py-2 text-[12px] font-semibold text-muted md:grid ${auditGrid(expert)}`}>
      <span>When</span>
      <span>Who</span>
      <span>What happened</span>
      <span>On</span>
      <span>Level</span>
      <span>Outcome</span>
      <span>Safeguard</span>
    </div>
  );
}

function RetentionNote() {
  return (
    <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
      The black box is append-only and kept for at least a year (DPDP Rule 6). Who acted, on what, what they did and when are kept unmasked so access can be investigated; personal details inside messages are masked. Agents can add to it, never edit or delete it.
    </p>
  );
}

/** The flight recorder: every message, tool call and decision, newest first. */
export function AuditPage() {
  const audit = useStore((s) => s.sim.audit);
  const requests = useStore((s) => s.sim.requests);
  const names = useNames();
  const expert = useExpert();
  const plain = usePlain();
  const canView = useCan('audit.view');
  const { emit, toast } = useActions();
  const [filter, setFilter] = useState<AuditFilter>(EMPTY_FILTER);
  const [limit, setLimit] = useState(PAGE);

  // The server keeps the entries from seats that may not read them, and sends everybody the counters.
  const sent = useStore((s) => s.sim.auditCounts);
  const counts = useMemo(() => sent ?? auditCounts(audit), [sent, audit]);
  const keyIndex = useMemo(() => requestKeyIndex(requests), [requests]);
  const rows = useMemo(() => filterAudit(audit, filter, names), [audit, filter, names]);

  const onChange = useCallback((next: AuditFilter) => {
    setFilter(next);
    setLimit(PAGE);
  }, []);

  const onDownload = () => {
    const ok = downloadCsv(auditToCsv(rows, names), `flightdeck-black-box-${new Date().toISOString().slice(0, 10)}.csv`);
    toast(ok ? { tone: 'good', title: 'CSV downloaded', body: `${rows.length} entries, with the filters you set.` } : { tone: 'bad', title: 'Couldn’t create the file', body: 'Your browser blocked the download.' });
  };

  return (
    <>
      <PageHeader
        eyebrow="Black box"
        icon={<ScrollText size={14} />}
        title="Everything is on the record"
        lede="Like a flight recorder: every hand-off, tool call, approval and refusal, by people, agents and the rules themselves. Nothing happens off the record, and nothing on it can be changed."
      />
      <AuditStats counts={counts} />
      {canView ? (
        <Card padded={false} className="overflow-hidden">
          <AuditFilters value={filter} onChange={onChange} onSafeguardsOn={() => emit({ type: EV.auditFiltered, data: { control: true } })} onDownload={onDownload} shown={Math.min(limit, rows.length)} total={rows.length} />
          <Header />
          {rows.length === 0 ? (
            <div className="p-4">
              {audit.length === 0 ? <EmptyState title="Nothing recorded yet" body="Every action by a person, an agent or the rules shows here as it happens." /> : <EmptyState title="Nothing matches" body="Try another filter, or clear the search." action={<Button size="sm" onClick={() => onChange(EMPTY_FILTER)}>Clear filters</Button>} />}
            </div>
          ) : (
            <ol className="divide-y divide-line" aria-label="Black box entries, newest first">
              {rows.slice(0, limit).map((e) => (
                <AuditRow key={e.id} entry={e} name={names[e.actor] ?? e.actor} requestId={e.target ? keyIndex.get(e.target) : undefined} expert={expert} plain={plain} />
              ))}
            </ol>
          )}
          {rows.length > limit && (
            <div className="border-t border-line p-3 text-center">
              <Button size="sm" variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
                Show {Math.min(PAGE, rows.length - limit)} more
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          <WallNotice reason="The full black box is for leadership, Security, tech leads, managers and the pipeline owner. Everyone can see that it exists and that the safeguards fired." />
          <NeedRole permission="audit.view" why="Your role sees the counters, not each entry." />
          <EmptyState icon={<Lock size={20} />} title="Entries hidden for your role" body="Switch to Imran (Security) or Rajiv (Head of Technology) to read every entry." />
        </div>
      )}
      <RetentionNote />
    </>
  );
}
