import { CheckCircle2, Clock, OctagonX, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Badge } from '../../../ui/Badge';
import { Card } from '../../../ui/Card';
import { cn } from '../../../ui/cn';
import { type HudState, KIND_COLOR, N, SIM_STATUS } from './kgSimData';
import { changedKeys } from './simState';

const STATUS_ICON = { synced: CheckCircle2, behind: Clock, indexing: Clock, failing: TriangleAlert, failed: OctagonX } as const;

/** Graph state tiles; a tile flashes when its value changes. */
export function SimHud({ hud }: { hud: HudState }) {
  const prev = useRef<HudState>(hud);
  const [flash, setFlash] = useState<Set<keyof HudState>>(new Set());
  useEffect(() => {
    const keys = changedKeys(prev.current, hud);
    prev.current = hud;
    if (!keys.length) return undefined;
    setFlash(new Set(keys));
    const t = window.setTimeout(() => setFlash(new Set()), 1400);
    return () => window.clearTimeout(t);
  }, [hud]);
  const st = SIM_STATUS[hud.status];
  const SI = STATUS_ICON[hud.status];
  const tile = (key: keyof HudState | 'size', label: string, value: ReactNode) => {
    const on = key === 'size' ? flash.has('nodes') || flash.has('edges') : flash.has(key);
    return (
      <div key={label} className={cn('rounded-xl border border-line px-3 py-2 transition-colors duration-700', on ? 'bg-hl' : 'bg-surface')}>
        <div className="text-[11.5px] font-semibold text-muted">{label}</div>
        <div className="mt-0.5 text-[14px] font-bold text-ink">{value}</div>
      </div>
    );
  };
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {tile('latest', 'Repo is at', <code className="font-mono">{hud.latest}</code>)}
        {tile('indexed', 'Graph is at', <code className="font-mono">{hud.indexed}</code>)}
        {tile(
          'status',
          'Status',
          <Badge tone={st.tone} icon={<SI size={12} aria-hidden="true" />}>
            {st.label}
          </Badge>,
        )}
        {tile(
          'size',
          'Graph size',
          <span className="tabular-nums">
            {hud.nodes.toLocaleString('en-IN')} nodes · {hud.edges.toLocaleString('en-IN')} links
          </span>,
        )}
        {tile('schema', 'Schema snapshot', hud.schema)}
        {tile('drift', 'Drift found', hud.drift)}
        {tile('dlq', 'Failed jobs', hud.dlq)}
      </div>
      <p className="mt-2 text-[12px] text-muted">For crm_portal on dev. The numbers are made up to show how they move.</p>
    </div>
  );
}

/** What a block does, where it runs, and what changed from the earlier CRM draft. */
export function SimInspector({ id }: { id: string }) {
  const d = N[id];
  if (!d) return null;
  const color = KIND_COLOR[d.k];
  return (
    <Card accent={color} className="h-full">
      <div className="text-[12px] font-bold" style={{ color: 'var(--muted)' }}>
        <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: color }} aria-hidden="true" />
        {d.kl}
      </div>
      <h4 className="mt-1 font-display text-[19px] leading-tight font-bold text-ink">{d.name}</h4>
      <p className="mt-2 text-[13.5px] text-ink-2">{d.text}</p>
      <h5 className="mt-3 mb-1 text-[12px] font-bold uppercase tracking-[0.08em] text-faint">What it does</h5>
      <ul className="space-y-1 text-[13px] text-ink-2">
        {d.list.map((x) => (
          <li key={x} className="flex gap-2">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ink-2" aria-hidden="true" />
            {x}
          </li>
        ))}
      </ul>
      <h5 className="mt-3 mb-1 text-[12px] font-bold uppercase tracking-[0.08em] text-faint">Runs on</h5>
      <div className="rounded-lg border border-line bg-surface-2 px-2.5 py-2 text-[13px] text-ink">{d.svc}</div>
      {d.chg && (
        <div className="mt-2 rounded-lg bg-hl px-2.5 py-2 text-[13px] text-ink">
          <b>Changed: </b>
          {d.chg}
        </div>
      )}
    </Card>
  );
}
