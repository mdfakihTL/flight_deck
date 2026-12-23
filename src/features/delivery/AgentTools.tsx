import { Wrench } from 'lucide-react';
import type { CrewMember } from '../../integrations/crewApi';
import { useExpert } from '../../store/hooks';

const times = (n: number): string => (n === 0 ? 'not used this week' : n === 1 ? 'used once this week' : `used ${n} times this week`);

/** What an agent can look up by itself while it works. FlightDeck runs the look-up and hands back the answer. */
export function AgentTools({ a }: { a: CrewMember }) {
  const expert = useExpert();
  if (a.tools.length === 0) return null;
  return (
    <div data-testid="crew-tools">
      <h4 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink"><Wrench size={13} aria-hidden="true" /> What it can look up by itself</h4>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-ink-2">
        {a.tools.map((t) => (
          <li key={t.name}>
            {t.plain}
            {!t.ready && <span className="text-warn-ink"> (not connected)</span>}
            {expert && <span className="block text-[12px] text-muted"><span className="font-mono">{t.name}</span>, {times(t.uses)}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The agent's own words of instruction, so anybody can see how it differs from the others. */
export function AgentInstructions({ a }: { a: CrewMember }) {
  if (!a.instructions) return null;
  return (
    <details data-testid="crew-instructions">
      <summary className="cursor-pointer text-[13px] font-semibold text-ink">Its own instructions</summary>
      <p className="mt-2 max-h-80 overflow-y-auto rounded-xl bg-surface-2 px-3.5 py-3 text-[12.5px] break-words whitespace-pre-wrap text-ink-2">{a.instructions}</p>
      {a.team === 'delivery' && <p className="mt-1.5 text-[12px] text-muted">After these come the house rules, which are the same for all agents.</p>}
    </details>
  );
}
