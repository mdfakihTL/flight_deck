import { Card, CardHeader } from '../../ui/Card';

const SOURCES: readonly { name: string; what: string }[] = [
  { name: 'The request’s own case file', what: 'What was asked, every answer, every decision and the documents people approved, so no agent asks the same thing twice.' },
  { name: 'Project memory', what: 'What TLE’s systems already have, asked from the team’s memory server for this very job.' },
  { name: 'Business context', what: 'How TLE works, in the words people added on the Radar’s Business context screen.' },
  { name: 'Earlier requests like this one', what: 'What was asked before, what was decided then and how it ended.' },
  { name: 'The projects made here', what: 'For every new project: what it is, whether its code lives on GitHub or in-house AWS, and what was pushed there.' },
];

/** The same for every agent, and nothing about it is hidden: each job keeps a record of what it was given. */
export function MemoryExplained() {
  return (
    <Card data-testid="crew-memory">
      <CardHeader title="How memory and context work" subtitle="Before every job, Flight Control gives the agent the same five things to read." />
      <ol className="grid gap-3 sm:grid-cols-2">
        {SOURCES.map((s, i) => (
          <li key={s.name} className="flex gap-3 text-[13.5px] text-ink-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[12px] font-bold text-ink" aria-hidden="true">{i + 1}</span>
            <span className="min-w-0"><strong className="block text-ink">{s.name}</strong>{s.what}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[13.5px] text-ink-2">While it works, an agent can look up more by itself: a table, an API, a file of the project. FlightDeck runs each look-up and only gives an agent the ones its job needs. They can only read.</p>
      <p className="mt-2 text-[13.5px] text-ink-2">Every job writes down what it read. Open a request and look under <strong className="text-ink">What the agents read</strong>. When a source had nothing or did not answer, it says so there too.</p>
    </Card>
  );
}
