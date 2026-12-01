import { IndianRupee, Scale, Users } from 'lucide-react';
import { rupees, rupeesShort } from '../../domain/format';
import { Card, CardHeader } from '../../ui/Card';
import { BarList } from '../../ui/charts';
import { VALUE, type ValueColumn } from './scoreData';

interface Row {
  label: string;
  cell: (c: ValueColumn) => string;
  strong?: boolean;
}

const ROWS: Row[] = [
  { label: 'Requests a month', cell: (c) => c.requests.toLocaleString('en-IN') },
  { label: 'People-hours per request', cell: (c) => c.hoursPer },
  { label: 'Hours back a month', cell: (c) => c.hoursBack.toLocaleString('en-IN') },
  { label: 'Equal to people’s time (176 h a month)', cell: (c) => `${c.people} people` },
  { label: 'Value of those hours at ₹450 an hour', cell: (c) => rupees(c.value) },
  { label: 'Agent cost (AI + AWS)', cell: (c) => rupees(c.cost) },
  { label: 'Net value a month', cell: (c) => rupees(c.net), strong: true },
  { label: 'Net value a year', cell: (c) => rupeesShort(c.net * 12), strong: true },
  { label: 'Return on each ₹1 spent on agents', cell: (c) => `${c.roi}×`, strong: true },
];

function ValueTable() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-140 border-separate border-spacing-0 text-[13.5px]">
        <caption className="sr-only">Time back and what it costs, per month, in three stages</caption>
        <thead>
          <tr>
            <th className="border-b border-line py-2 pr-3 text-left text-[12px] font-semibold text-muted">Per month</th>
            {VALUE.map((c) => (
              <th key={c.id} className="border-b border-line px-3 py-2 text-left">
                <span className="block text-[13.5px] font-bold text-ink">{c.title}</span>
                <span className="block text-[11.5px] font-semibold text-muted">{c.when}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.label} className={r.strong ? 'bg-surface-2' : undefined}>
              <th scope="row" className="border-b border-line py-2 pr-3 text-left font-semibold text-ink-2">
                {r.label}
              </th>
              {VALUE.map((c) => (
                <td key={c.id} className={`border-b border-line px-3 py-2 tabular-nums ${r.strong ? 'font-bold text-ink' : 'text-ink-2'}`}>
                  {r.cell(c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ValueCompare() {
  const bars = VALUE.map((c) => ({ id: c.id, label: `${c.title} · ${c.when}`, value: c.net, color: 'var(--good)', hint: `${c.roi}× return · ${c.hoursBack.toLocaleString('en-IN')} hours back` }));
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader icon={<IndianRupee size={18} />} eyebrow="Value*" title="Time back, and what it costs" subtitle="Hours back are capacity: room for new work. The ₹ shows what those hours are worth, not cash saved." />
        <ValueTable />
        <p className="mt-3 text-[12px] text-muted">
          Cost: Phase 1 is ₹350 a request for AI plus ₹15,000 a month for AWS. Phase 2 assumes ₹500 a request and ₹25,000 a month. * Estimates from the jury response (26 Nov 2026).
        </p>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader icon={<Scale size={18} />} eyebrow="One figure" title="Net value a month" subtitle="One series, one axis: what is left after paying the agents." />
          <BarList data={bars} format={(v) => rupeesShort(v)} />
          <div className="mt-3 rounded-xl bg-surface-2 px-3 py-2.5 text-[12.5px] text-ink-2">
            <span className="font-bold text-ink">The cost line we say out loud:</span> expected ₹930 a day for all six agents; the system can never spend more than ₹1,000 per agent per day.
          </div>
        </Card>
        <Card>
          <CardHeader icon={<Users size={18} />} eyebrow="Capacity" title="2× committed, 3× target" />
          <ul className="space-y-2 text-[13px] text-ink-2">
            <li>On work that runs through the pipeline: 16 → 8 people-hours a request (2×), and 5.3 with the Phase 2 agents (3×).</li>
            <li>
              Honest whole-team check: if 60% of a 48-person team’s time is pipeline work, it delivers like <span className="font-bold text-ink">≈77 people at 2×</span> and <span className="font-bold text-ink">≈106 at 3×</span>, not 96 or 144.
            </li>
            <li>The jury’s project: 20 engineers × 3 months = 60 engineer-months → 30 at 2×, 20 at 3×. “5 engineers in a month” would be 12×; we don’t claim it.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
