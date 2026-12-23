import { fmtDayTime } from '../../domain/time';
import { spent } from '../../domain/delivery';
import type { LiveRun } from '../../integrations/deliveryApi';
import { Badge } from '../../ui/Badge';

const AGENT: Readonly<Record<string, string>> = {
  'flightdeck-poa': 'POA', 'flightdeck-architect': 'Architecture agent', 'flightdeck-tester': 'Testing agent', 'flightdeck-devops': 'AWS DevOps agent', 'flightdeck-coder': 'Coding agent',
};
const JOB: Readonly<Record<string, string>> = {
  analyse: 'Read the request, write the BRD', interview: 'Ask about the design', design: 'Write the architecture', plan: 'Split into stories',
  test_plan: 'Write the tests', release_plan: 'Plan the release', code: 'Write the code for a story', check: 'Read the code against the tests',
};

/** The server names what a job was given only to seats that follow every request: it can quote other people's. */
const UNSEEN = <span className="text-faint">Not shown to your seat</span>;

/** What the project memory said for this job, or why there is nothing from it. */
function Memory({ memory }: { memory: LiveRun['memory'] }) {
  if (!memory) return UNSEEN;
  if (memory.asked === false) return <span className="text-faint">Not asked</span>;
  if (!memory.text) return <Badge tone="warn">No answer</Badge>;
  return (
    <details>
      <summary className="cursor-pointer text-[13px] font-semibold text-ink">Looked up{memory.confidence ? ` · ${memory.confidence}` : ''}</summary>
      {memory.question && <p className="mt-1 text-[12.5px] text-muted">Asked: {memory.question}</p>}
      <p className="mt-1 max-h-48 overflow-y-auto text-[12.5px] break-words whitespace-pre-wrap text-ink-2">{memory.text}</p>
    </details>
  );
}

/** What it looked up by itself, in order. */
function LookedUp({ tools }: { tools: LiveRun['tools'] }) {
  if (!tools) return UNSEEN;
  if (tools.length === 0) return <span className="text-faint">Nothing: it had enough</span>;
  return (
    <details>
      <summary className="cursor-pointer text-[13px] font-semibold text-ink">{tools.length} {tools.length === 1 ? 'look-up' : 'look-ups'}</summary>
      <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto text-[12.5px] text-ink-2">
        {tools.map((t, i) => <li key={`${i}-${t.tool}`} className="break-words">{t.plain}{t.input ? `: ${t.input}` : ''}{t.ok ? '' : ' (no answer)'}</li>)}
      </ul>
    </details>
  );
}

/** An answer that came after a person had moved the request on is no fault of the agent. */
function Outcome({ run }: { run: LiveRun }) {
  if (run.status === 'ok') return null;
  if (run.status === 'not_used') return <span className="block max-w-[260px] text-[12.5px] text-muted">Not used: a person had moved it on meanwhile.</span>;
  return <span className="block max-w-[260px] text-[12.5px] break-words text-bad-ink">{run.error ?? 'It did not finish.'}</span>;
}

const names = (list: readonly { id: string; title: string }[]): string => list.map((x) => x.title).join('; ');

/** Every job an agent did on this request: how it went, and what memory and context it was given. */
export function AgentRuns({ runs }: { runs: readonly LiveRun[] }) {
  if (runs.length === 0) return <p className="text-[13.5px] text-muted">No agent has worked on it yet.</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-line" data-testid="agent-runs">
      <table className="w-full min-w-[1000px] text-left text-[13px]">
        <thead className="bg-surface-2 text-[12px] text-muted">
          <tr>{['Job', 'Agent', 'When', 'Took', 'Answers tried', 'Looked up by itself', 'Project memory', 'Business context', 'Past requests'].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {runs.map((x) => (
            <tr key={x.id} className="border-t border-line align-top">
              <td className="px-3 py-2">
                <span className="block font-semibold text-ink">{JOB[x.job] ?? x.job}</span>
                <Outcome run={x} />
              </td>
              <td className="px-3 py-2 text-ink-2">{AGENT[x.agent] ?? x.agent}</td>
              <td className="px-3 py-2 whitespace-nowrap text-ink-2">{fmtDayTime(x.at)}</td>
              <td className="px-3 py-2 whitespace-nowrap text-ink-2 tabular-nums">{x.ms === null ? '' : spent(x.ms)}</td>
              <td className="px-3 py-2 text-ink-2 tabular-nums">{x.tries}</td>
              <td className="max-w-[280px] px-3 py-2"><LookedUp tools={x.tools} /></td>
              <td className="max-w-[320px] px-3 py-2"><Memory memory={x.memory} /></td>
              <td className="max-w-[220px] px-3 py-2 text-ink-2">{!x.context ? UNSEEN : x.context.sources.length ? names(x.context.sources) : <span className="text-faint">None added yet</span>}</td>
              <td className="max-w-[220px] px-3 py-2 text-ink-2">{!x.past ? UNSEEN : x.past.requests.length ? names(x.past.requests) : <span className="text-faint">None alike</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
