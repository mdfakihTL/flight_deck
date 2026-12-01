import { Link2 } from 'lucide-react';
import { Card, CardHeader } from '../../ui/Card';

interface FieldRow {
  field: string;
  means: string;
  example: string;
  required?: boolean;
}

const ROWS: FieldRow[] = [
  { field: 'agent.id', means: 'A short id: lowercase letters, numbers and dashes. Used in readbacks and the black box.', example: 'ux-reviewer', required: true },
  { field: 'agent.name · mission', means: 'What people call it, and one sentence on what it does.', example: 'UX Reviewer · Compares built screens with the mockup…', required: true },
  { field: 'agent.lane', means: 'Which side of the walls: business, build, test, uat or platform.', example: 'test', required: true },
  { field: 'agent.owner', means: 'The person who answers for the agent.', example: 'Nikhil', required: true },
  { field: 'agent.phase · icon · color', means: 'Roadmap phase it belongs to, its icon and its colour (#RRGGBB).', example: '2 · scan-eye · #00B894' },
  { field: 'agent.artifactUrl', means: 'A link to the team’s own page about this agent. Shown on its card in the crew.', example: 'https://claude.ai/artifact/…' },
  { field: 'brain', means: 'Provider (bedrock-india, ai-api or none), model and tier. All calls go through ask_ai().', example: 'bedrock-india · Claude Opus 5.5 · deep' },
  { field: 'work.starts · never', means: 'What wakes it up, and the lines it must never cross. At least one of each.', example: 'Every pull request · Approves anything', required: true },
  { field: 'work.reads · writes · handsTo', means: 'Its inputs, its outputs and who gets its work next.', example: 'Code diff · Findings · Security lead' },
  { field: 'crew.uses', means: 'Subagents already on the floor that it borrows. Walls are checked.', example: 'pii-shield, kg-navigator' },
  { field: 'crew.brings', means: 'Subagents it brings with it, exclusive to it.', example: '{ id: "screen-differ", kind: "tool", … }' },
  { field: 'contextPack', means: 'What goes in its context pack. It never sees the whole graph.', example: 'Approved mockups, Graph: Symbol' },
  { field: 'commands', means: 'Catalogue commands it may ask for. Each has a fixed approval level; others go to L3.', example: 'run_sandbox_tests, file_jira_bug' },
  { field: 'budget', means: 'Daily ceiling and cap per job, in rupees. Above ₹1,000 a day Finance is asked.', example: '{ dailyCeiling: 400, perJobCap: 35 }' },
  { field: 'readback', means: 'The fields it repeats back before it starts, and what it hands over when done.', example: 'inputs: build id, mockup version' },
  { field: 'evals', means: 'How it scored when it replayed finished requests: readback match and first-pass rate.', example: '{ readbackMatch: 0.92, firstPass: 0.86, pastRequestsReplayed: 25 }' },
];

export function FieldReference() {
  return (
    <Card>
      <CardHeader eyebrow="Reference" title="What goes in an agent card" subtitle="One card per agent. Every bot whisperer fills the same fields, so every agent is checked the same way." />
      <div className="-mx-5 overflow-x-auto px-5">
        <table className="w-full min-w-160 border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-line text-[12px] text-muted">
              <th className="py-2 pr-4 font-semibold">Field</th>
              <th className="py-2 pr-4 font-semibold">What it means</th>
              <th className="py-2 font-semibold">Example</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.field} className="border-b border-line align-top last:border-0">
                <td className="py-2 pr-4 font-mono text-[12.5px] whitespace-nowrap text-ink">
                  {r.field}
                  {r.required && <span className="ml-1.5 font-sans text-[11px] font-bold text-bad-ink">required</span>}
                </td>
                <td className="py-2 pr-4 text-ink-2">{r.means}</td>
                <td className="py-2 font-mono text-[12px] text-muted">{r.example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 flex items-start gap-2 text-[12.5px] text-muted">
        <Link2 size={14} className="mt-0.5 shrink-0" />
        Teams are sending their own agent pages. Put that link in <span className="font-mono">agent.artifactUrl</span> and it appears on the agent’s card in the crew.
      </p>
    </Card>
  );
}
