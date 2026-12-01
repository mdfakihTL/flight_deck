import { CheckCircle2, Clock, LoaderCircle, OctagonX, TriangleAlert } from 'lucide-react';
import type { RepoSync, SyncStatus } from '../../../domain/graph/types';
import { num } from '../../../domain/format';
import { useStore } from '../../../store/useStore';
import { Badge, type Tone } from '../../../ui/Badge';
import { Card } from '../../../ui/Card';
import { TimeAgo } from '../../../ui/Layout';

const STATUS: Record<SyncStatus, { label: string; tone: Tone; icon: typeof CheckCircle2; spin?: boolean }> = {
  synced: { label: 'Synced', tone: 'good', icon: CheckCircle2 },
  behind: { label: 'Behind', tone: 'warn', icon: Clock },
  indexing: { label: 'Indexing', tone: 'accent', icon: LoaderCircle, spin: true },
  failing: { label: 'Failing', tone: 'bad', icon: TriangleAlert },
  failed: { label: 'Failed, last good graph kept', tone: 'bad', icon: OctagonX },
};

export function SyncPill({ status }: { status: SyncStatus }) {
  const s = STATUS[status];
  const I = s.icon;
  return (
    <Badge tone={s.tone} icon={<I size={12} className={s.spin ? 'animate-spin' : undefined} aria-hidden="true" />}>
      {s.label}
    </Badge>
  );
}

function Row({ r }: { r: RepoSync }) {
  const behind = r.indexed !== r.latest;
  return (
    <tr className="border-b border-line last:border-0">
      <td className="py-2 pr-3 font-mono text-[12.5px] text-ink">{r.repo}</td>
      <td className="py-2 pr-3">
        <span className="rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[12px] text-ink-2">{r.branch}</span>
      </td>
      <td className="py-2 pr-3 font-mono text-[12.5px] text-ink">{r.indexed}</td>
      <td className={`py-2 pr-3 font-mono text-[12.5px] ${behind ? 'font-bold text-warn-ink' : 'text-ink-2'}`}>{r.latest}</td>
      <td className="py-2 pr-3">
        <SyncPill status={r.status} />
      </td>
      <td className="py-2 pr-3 text-[12.5px] text-muted">
        <TimeAgo at={r.lastRun} />
      </td>
      <td className="py-2 text-right text-[12.5px] whitespace-nowrap text-ink-2 tabular-nums">
        {num(r.nodes)} nodes · {num(r.edges)} links
      </td>
    </tr>
  );
}

/** Freshness per repo and branch: what the graph is at, what the repo is at. */
export function RepoSyncTable() {
  const repos = useStore((s) => s.sim.repos);
  const stale = repos.filter((r) => r.indexed !== r.latest);
  return (
    <Card padded={false} className="overflow-hidden">
      <div className="border-b border-line px-4 py-3">
        <div className="font-display text-[16px] font-bold text-ink">Is the graph current?</div>
        <div className="text-[12.5px] text-muted">Re-indexed after every merge to dev, uat or master (about 10 minutes), and in full every night at 02:00.</div>
      </div>
      <div className="overflow-x-auto px-4">
        <table className="w-full min-w-180 text-left">
          <caption className="sr-only">Graph freshness for each repo and branch</caption>
          <thead>
            <tr className="border-b border-line text-[11.5px] font-bold uppercase tracking-[0.08em] text-faint">
              <th className="py-2 pr-3">Repo</th>
              <th className="py-2 pr-3">Branch</th>
              <th className="py-2 pr-3">Graph is at</th>
              <th className="py-2 pr-3">Repo is at</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Last run</th>
              <th className="py-2 text-right">Size</th>
            </tr>
          </thead>
          <tbody>
            {repos.map((r) => (
              <Row key={`${r.repo}-${r.branch}`} r={r} />
            ))}
          </tbody>
        </table>
      </div>
      {stale.length > 0 && (
        <div className="m-4 mt-2 flex items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--warn)_45%,transparent)] bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] px-3 py-2 text-[13px] text-ink-2">
          <Clock size={15} className="mt-0.5 shrink-0 text-warn-ink" aria-hidden="true" />
          <span>
            Stale is said out loud. Every answer about {stale.map((r) => `${r.repo} (${r.branch})`).join(', ')} now says:{' '}
            {stale.map((r) => (
              <span key={r.repo + r.branch} className="font-mono text-ink">
                graph at {r.indexed}, repo at {r.latest}
              </span>
            ))}
            . Agents read the branch directly for anything newer.
          </span>
        </div>
      )}
    </Card>
  );
}
