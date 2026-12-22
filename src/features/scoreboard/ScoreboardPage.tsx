import { Gauge, Trophy } from 'lucide-react';
import { DEMO_DATA } from '../../config/demoData';
import { TechReveal } from '../../components/RoleHints';
import { PageHeader, Section } from '../../ui/Layout';
import { BeforeAfter } from './BeforeAfter';
import { AgentBoard, DepartmentBoard } from './Leaderboards';
import { ValueCompare } from './ValueCompare';

/** "Is it working?" Before → now → target, the value case, and team leaderboards. */
export function ScoreboardPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Scoreboard"
        icon={<Trophy size={14} />}
        title="Is it working?"
        lede={DEMO_DATA ? 'Speed, quality and money, before and after. Live numbers come from the demo floor; anything marked * is an estimate until the Auditor validates the baseline.' : 'Speed, quality and money: where we started and where we want to be. The “now” numbers fill in as real work is measured; anything marked * is an estimate until the Auditor validates the baseline.'}
      />
      <Section title="Before → now → target" subtitle="The problems we started with, and where each one stands.">
        <BeforeAfter />
        <TechReveal className="mt-3" label="How these are measured">
          <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-ink-2">
            <li>Average age: mean of (now − created) over open requests{DEMO_DATA && ' on the demo floor'}.</li>
            <li>Rework: loops sent back from review, UAT or failed tests, divided by all requests.</li>
            <li>Baselines: TDRF problem statement (8 Sep 2026), live TDRF dashboard (23 Nov 2026), jury response (26 Nov 2026).</li>
            <li>Only numbers the Auditor validates count. The baseline goes in before the build; the actuals after the live run (18–31 Dec 2026).</li>
          </ul>
        </TechReveal>
      </Section>
      <Section title="The value case" subtitle="Counted by Finance’s rate card: the live run plus 3 years, pilot volume only. One cost figure, and no claim we can’t defend.">
        <ValueCompare />
      </Section>
      {DEMO_DATA && <Section detail title="Leaderboards" subtitle="Friendly competition between teams and agents. Individuals are never ranked (Work Discovery guardrail).">
        <div className="grid gap-4 2xl:grid-cols-2">
          <DepartmentBoard />
          <AgentBoard />
        </div>
        <p className="mt-3 flex items-center gap-2 text-[12.5px] text-muted">
          <Gauge size={14} aria-hidden="true" /> Medals reset every month. Team badges show what each team is best at, not who is worst.
        </p>
      </Section>}
    </div>
  );
}
