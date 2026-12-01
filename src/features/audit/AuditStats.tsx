import { Gavel, OctagonX, ScrollText, ShieldCheck } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Stat, Tip } from '../../ui/Layout';
import type { AuditCounts } from './auditUtils';
import { CONTROL_INFO } from './controlInfo';

/** Counters everyone may see: how much was recorded, blocked, safeguarded and decided by people. */
export function AuditStats({ counts }: { counts: AuditCounts }) {
  return (
    <div className="mb-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Actions recorded" value={counts.total} icon={<ScrollText size={14} />} hint="Every message, tool call and decision" tone="var(--fc)" />
        <Stat label="Blocked by the rules" value={counts.blocked} icon={<OctagonX size={14} />} hint="Walls, levels and fences that held" tone="var(--bad)" />
        <Stat label="Safeguards fired" value={counts.safeguards} icon={<ShieldCheck size={14} />} hint="Evidence that the DPDP controls work" tone="var(--good)" />
        <Stat label="Decisions by people" value={counts.decisions} icon={<Gavel size={14} />} hint="Gates, keys and answers" tone="var(--person)" />
      </div>
      {counts.byControl.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
          <span>Controls that fired:</span>
          {counts.byControl.map((c) => (
            <Tip key={c.control} text={CONTROL_INFO[c.control]?.label ?? c.control}>
              <Badge tone="good" icon={<ShieldCheck size={12} />}>
                {c.control} × {c.count}
              </Badge>
            </Tip>
          ))}
        </div>
      )}
    </div>
  );
}
