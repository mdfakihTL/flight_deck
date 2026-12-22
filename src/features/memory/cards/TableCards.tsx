import { CheckCircle2, PencilLine, Table2, TriangleAlert, Undo2 } from 'lucide-react';
import { NeedRole } from '../../../components/RoleHints';
import { personaById } from '../../../data/people';
import type { TableCard } from '../../../domain/types';
import { useActions, useCan } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { Badge, type Tone } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { Card } from '../../../ui/Card';
import { EmptyState } from '../../../ui/Layout';

const STATUS: Record<TableCard['status'], { label: string; tone: Tone; icon: typeof CheckCircle2 }> = {
  approved: { label: 'Approved', tone: 'good', icon: CheckCircle2 },
  draft: { label: 'Draft', tone: 'neutral', icon: PencilLine },
  needs_review: { label: 'Needs review', tone: 'warn', icon: TriangleAlert },
};

function CardView({ card, canApprove }: { card: TableCard; canApprove: boolean }) {
  const { decideTableCard } = useActions();
  const s = STATUS[card.status];
  const SI = s.icon;
  const approver = card.approvedBy ? personaById(card.approvedBy)?.name ?? card.approvedBy : null;
  return (
    <Card accent={card.status === 'approved' ? 'var(--good)' : card.status === 'needs_review' ? 'var(--warn)' : 'var(--line-2)'} className="flex flex-col">
      <div className="flex flex-wrap items-center gap-2">
        <Table2 size={16} className="text-test" aria-hidden="true" />
        <span className="font-mono text-[15px] font-bold text-ink">{card.table}</span>
        <Badge>{card.project}</Badge>
        <Badge tone={s.tone} icon={<SI size={12} aria-hidden="true" />} className="ml-auto">
          {s.label}
        </Badge>
      </div>
      <p className="mt-2 text-[13.5px] text-ink-2">{card.meaning}</p>
      <ul className="mt-3 space-y-1.5">
        {card.columns.map((c) => (
          <li key={c.name} className="grid grid-cols-[110px_minmax(0,1fr)] gap-2 text-[12.5px]">
            <span className="truncate font-mono text-ink">{c.name}</span>
            <span className="text-ink-2">{c.note}</span>
          </li>
        ))}
      </ul>
      {card.rules.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-xl bg-surface-2 px-3 py-2">
          {card.rules.map((r) => (
            <li key={r} className="text-[12.5px] font-semibold text-ink">
              {r}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 text-[12px] text-muted">
        <span>Schema seen {card.schemaSeen}</span>
        {approver && <span>· approved by {approver}</span>}
        {canApprove && (
          <span className="ml-auto flex gap-1.5">
            {card.status !== 'approved' ? (
              <Button size="sm" variant="good" icon={<CheckCircle2 size={14} />} onClick={() => decideTableCard(card.table, true)}>
                Approve card
              </Button>
            ) : (
              <Button size="sm" variant="ghost" icon={<Undo2 size={14} />} onClick={() => decideTableCard(card.table, false)}>
                Send back
              </Button>
            )}
          </span>
        )}
      </div>
    </Card>
  );
}

/** What no schema says, written down once and approved by a tech lead. */
export function TableCards() {
  const cards = useStore((s) => s.sim.tableCards);
  const canApprove = useCan('memory.cards');
  return (
    <div className="space-y-3">
      <p className="max-w-[78ch] text-[14px] text-muted">
        Units, timezones, what each status value means, columns never to write directly. One short card for each of the 20 to 30 most-used tables. Agents may draft a card; a tech lead approves it before agents rely on it. A schema change to a carded table flags its card for review.
      </p>
      {!canApprove && <NeedRole permission="memory.cards" why="Only a tech lead approves table cards." />}
      {cards.length === 0 && <EmptyState icon={<Table2 size={22} />} title="No table cards yet" body="Cards show here once agents or people draft them." />}
      <div className="grid gap-3 lg:grid-cols-2">
        {cards.map((c) => (
          <CardView key={c.table} card={c} canApprove={canApprove} />
        ))}
      </div>
    </div>
  );
}
