import { motion } from 'framer-motion';
import { Eye, Fuel, HandCoins, PencilRuler } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LocalOnlyNote } from '../../components/LocalOnlyNote';
import { DEPARTMENTS } from '../../data/org';
import { deptRunsOwnPipeline } from '../../domain/era';
import { rupees } from '../../domain/format';
import type { Department } from '../../domain/types';
import { useCan } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { PageHeader, Section } from '../../ui/Layout';
import { AgentCeilings } from './AgentCeilings';
import { monthContext } from './budgetMath';
import { CompanyStrip } from './CompanyStrip';
import { DeptCard } from './DeptCard';
import { DeptDrawer } from './DeptDrawer';
import { WhoPays } from './WhoPays';

function TopUpBanner({ onOpen }: { onOpen: (d: Department) => void }) {
  const budgets = useStore((s) => s.sim.budgets);
  const canDecide = useCan('budget.setDept');
  const pending = budgets.filter((b) => b.topUp?.status === 'pending');
  if (!pending.length || !canDecide) return null;
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--warn)_50%,transparent)] bg-[color-mix(in_srgb,var(--warn)_10%,var(--surface))] px-4 py-3">
      <HandCoins size={20} className="text-warn-ink" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-[13.5px] text-ink-2">
        <b className="text-ink">{pending.length === 1 ? 'A department wants more fuel.' : `${pending.length} departments want more fuel.`}</b>{' '}
        {pending.map((b) => `${DEPARTMENTS.find((d) => d.id === b.dept)?.name ?? b.dept}: +${rupees(b.topUp?.amount ?? 0)}`).join(' · ')}
      </div>
      {pending.map((b) => {
        const d = DEPARTMENTS.find((x) => x.id === b.dept);
        return d ? (
          <Button key={b.dept} size="sm" variant="primary" onClick={() => onOpen(d)}>
            Answer {d.short}
          </Button>
        ) : null;
      })}
    </motion.div>
  );
}

/** Departmental AI budgets: every department gets a monthly tank of AI fuel. */
export function BudgetsPage() {
  const budgets = useStore((s) => s.sim.budgets);
  const now = useStore((s) => s.sim.now);
  const era = useStore((s) => s.sim.era);
  const canSet = useCan('budget.setDept');
  const [open, setOpen] = useState<Department | null>(null);
  const ctx = useMemo(() => monthContext(now), [now]);

  return (
    <>
      <PageHeader
        eyebrow="Budgets"
        icon={<Fuel size={14} />}
        title="Every department gets a tank of AI fuel"
        lede="Agents cost money every time they think. Each department has a monthly budget, every agent a daily ceiling, and nothing ever spends past them without a person saying so."
        actions={canSet ? <Badge tone="accent" icon={<PencilRuler size={12} />}>You can set budgets</Badge> : <Badge icon={<Eye size={12} />}>View only</Badge>}
      />
      <LocalOnlyNote>No real AI spend is connected yet, so every amount starts at zero. Budgets you set here are kept in this browser only.</LocalOnlyNote>
      <TopUpBanner onOpen={setOpen} />
      <CompanyStrip />
      <Section title="Departments" subtitle="Tap a department to see its month, who spent the money and on what.">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {DEPARTMENTS.map((d, i) => {
            const b = budgets.find((x) => x.dept === d.id);
            if (!b) return null;
            return (
              <motion.div key={d.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <DeptCard dept={d} budget={b} ctx={ctx} ownPipeline={deptRunsOwnPipeline(d.id, era)} onOpen={() => setOpen(d)} />
              </motion.div>
            );
          })}
        </div>
      </Section>
      <Section detail title="Agents" subtitle="The second safety net: a daily ceiling for every agent.">
        <AgentCeilings />
      </Section>
      <Section detail title="The rules">
        <WhoPays />
      </Section>
      <DeptDrawer dept={open} ctx={ctx} onClose={() => setOpen(null)} />
    </>
  );
}
