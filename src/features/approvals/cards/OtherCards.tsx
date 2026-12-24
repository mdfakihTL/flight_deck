import { CheckCircle2, GraduationCap, Table2, Wallet, XCircle } from 'lucide-react';
import { deptById } from '../../../data/org';
import { forecastMonthEnd, isUnset, usedRatio } from '../../../domain/budget';
import { pct, rupees } from '../../../domain/format';
import { daysInMonth, istParts } from '../../../domain/time';
import type { DeptId } from '../../../domain/types';
import type { InboxItem } from '../../../store/selectors';
import { useActions, useNames, useNow } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { ActorAvatar, PersonAvatar } from '../../../ui/Avatar';
import { Badge } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { deptVar } from '../../../ui/colors';
import { FuelGauge } from '../../../ui/Meters';
import { personName } from '../../requests/shared/requestHelpers';
import { targetOf } from '../approvalsHelpers';
import { CardShell } from './CardShell';

export function TopUpCard({ item }: { item: InboxItem }) {
  const dept = targetOf(item) as DeptId;
  const budget = useStore((s) => s.sim.budgets.find((b) => b.dept === dept));
  const now = useNow();
  const { decideTopUp } = useActions();
  if (!budget?.topUp) return null;
  const used = usedRatio(budget);
  const p = istParts(now);
  const forecast = forecastMonthEnd(budget.spentMTD, Math.max(1, p.day - 1), daysInMonth(now));
  const d = deptById(dept);
  return (
    <CardShell accent={deptVar(dept)} badges={<Badge icon={<Wallet size={11} />} dot={deptVar(dept)}>{d.name}</Badge>} title={`${rupees(budget.topUp.amount)} more AI budget for ${d.name}`} detail={<span className="inline-flex items-center gap-1.5"><PersonAvatar id={budget.topUp.by} size="xs" /> {personName(budget.topUp.by)} asked</span>} dueAt={item.dueAt}>
      <div className="flex flex-wrap items-center gap-4">
        {!isUnset(budget) && <FuelGauge used={used} size={104} label="left" />}
        <ul className="min-w-50 flex-1 space-y-1 text-[13px] text-ink-2">
          <li>
            Used <strong className="text-ink">{rupees(budget.spentMTD)}</strong>{isUnset(budget) ? ', no budget set yet' : ` of ${rupees(budget.monthly)} (${pct(used)})`}
          </li>
          <li>
            At today’s pace: <strong className="text-ink">{rupees(forecast)}</strong> by month end
          </li>
          <li className="text-muted">Without a top-up, non-urgent work waits for the head’s yes. Urgent work always continues.</li>
        </ul>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="primary" icon={<CheckCircle2 size={15} />} onClick={() => decideTopUp(dept, true)}>
          Approve {rupees(budget.topUp.amount)}
        </Button>
        <Button variant="secondary" icon={<XCircle size={15} />} onClick={() => decideTopUp(dept, false)}>
          Refuse
        </Button>
      </div>
    </CardShell>
  );
}

export function LessonCard({ item }: { item: InboxItem }) {
  const lesson = useStore((s) => s.sim.lessons.find((l) => l.id === targetOf(item)));
  const names = useNames();
  const { decideLesson } = useActions();
  if (!lesson) return null;
  return (
    <CardShell accent="var(--memory)" badges={<Badge tone="memory" icon={<GraduationCap size={11} />}>Lesson · from {lesson.fromKey}</Badge>} title={`“${lesson.text}”`} detail={<span className="inline-flex items-center gap-1.5"><ActorAvatar id={lesson.proposedBy} size="xs" /> Proposed by the {names[lesson.proposedBy] ?? lesson.proposedBy}</span>}>
      <p className="mb-3 text-[12.5px] text-muted">Approve it and every agent follows it from the next job, with this case as the evidence.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" icon={<CheckCircle2 size={15} />} onClick={() => decideLesson(lesson.id, true)}>
          Teach every agent
        </Button>
        <Button variant="secondary" icon={<XCircle size={15} />} onClick={() => decideLesson(lesson.id, false)}>
          Reject
        </Button>
      </div>
    </CardShell>
  );
}

export function TableCardCard({ item }: { item: InboxItem }) {
  const card = useStore((s) => s.sim.tableCards.find((c) => c.table === targetOf(item)));
  const { decideTableCard } = useActions();
  if (!card) return null;
  return (
    <CardShell accent="var(--memory)" badges={<><Badge tone="memory" icon={<Table2 size={11} />}>{card.project}</Badge><Badge tone={card.status === 'needs_review' ? 'warn' : 'neutral'}>{card.status === 'needs_review' ? 'Schema changed' : 'Agent draft'}</Badge></>} title={<span className="font-mono">{card.table}</span>} detail={card.meaning}>
      <ul className="mb-3 space-y-1 text-[12.5px]">
        {card.columns.slice(0, 3).map((c) => (
          <li key={c.name} className="text-ink-2">
            <code className="font-mono text-ink">{c.name}</code> · {c.note}
          </li>
        ))}
        {card.rules.map((r) => (
          <li key={r} className="text-muted">
            Rule: {r}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" icon={<CheckCircle2 size={15} />} onClick={() => decideTableCard(card.table, true)}>
          Approve card
        </Button>
        <Button variant="secondary" onClick={() => decideTableCard(card.table, false)}>
          Send back
        </Button>
      </div>
    </CardShell>
  );
}
