import { AlertTriangle, Coins, Info } from 'lucide-react';
import { rupees } from '../../../domain/format';
import { Slider } from '../../../ui/Controls';
import { ChipList } from '../ChipList';
import { COMPANY_CEILING } from '../draft';
import type { StepProps } from './types';

const STARTS = ['A deploy reaches dev', 'A request is Open', 'Every pull request', 'Nightly at 2 AM', 'QA types /agent test', 'A production alarm'];
const WRITES = ['A report with evidence', 'JIRA bugs', 'A case-file note', 'A Google Chat post', 'A draft for a person to approve'];
const HANDS = ['QA (H5)', 'The developer', 'The tech lead', 'The product owner', 'Flight Control (next step)'];
const NEVERS = ['Approves anything', 'Writes product code', 'Reads personal data', 'Works outside its branch', 'Acts without a readback'];

export function BudgetStep({ draft, update }: StepProps) {
  const jobsPerDay = draft.perJobCap > 0 ? Math.floor(draft.dailyCeiling / draft.perJobCap) : 0;
  const over = draft.dailyCeiling > COMPANY_CEILING;
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-line bg-surface-2 p-4">
        <div className="grid gap-5 sm:grid-cols-2">
          <Slider label="Daily ceiling" value={draft.dailyCeiling} min={0} max={1500} step={50} format={(v) => `${rupees(v)} a day`} onChange={(v) => update((d) => ({ ...d, dailyCeiling: v }))} />
          <Slider label="Cap per job" value={draft.perJobCap} min={5} max={300} step={5} format={(v) => `${rupees(v)} a job`} onChange={(v) => update((d) => ({ ...d, perJobCap: v }))} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Coins size={13} /> About {jobsPerDay} job{jobsPerDay === 1 ? '' : 's'} a day before it rests until midnight.
          </span>
          <span>Company default: {rupees(COMPANY_CEILING)} per agent per day.</span>
        </div>
        {over && (
          <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--warn)_50%,transparent)] bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] px-3 py-2 text-[13px] text-ink">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-warn-ink" />
            Above the company ceiling of {rupees(COMPANY_CEILING)} a day: Finance will be asked before this agent goes live.
          </div>
        )}
        <p className="mt-3 flex items-start gap-2 text-[12.5px] text-muted">
          <Info size={13} className="mt-0.5 shrink-0" />
          Its spend is charged to the department that raised each request; platform work is charged to Technology. Over its cap a request holds and asks.
        </p>
      </div>
      <ChipList label="What starts it" required hint="The events that wake it up. It never starts on its own." values={draft.starts} onChange={(starts) => update((d) => ({ ...d, starts }))} placeholder="eg A deploy reaches dev" suggestions={STARTS} />
      <ChipList label="What it produces" hint="Outputs it hands back through Flight Control." values={draft.writes} onChange={(writes) => update((d) => ({ ...d, writes }))} placeholder="eg A report with evidence" suggestions={WRITES} />
      <ChipList label="Who gets its work next" values={draft.handsTo} onChange={(handsTo) => update((d) => ({ ...d, handsTo }))} placeholder="eg QA (H5)" suggestions={HANDS} />
      <ChipList label="It must never" required tone="never" hint="Hard lines, checked by Flight Control and written into its readback." values={draft.never} onChange={(never) => update((d) => ({ ...d, never }))} placeholder="eg Approves anything" suggestions={NEVERS} />
    </div>
  );
}
