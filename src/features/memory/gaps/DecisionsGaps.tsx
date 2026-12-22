import { CircleHelp, FileText, GitMerge, Network, Puzzle, Target } from 'lucide-react';
import { DEMO_DATA } from '../../../config/demoData';
import { Badge } from '../../../ui/Badge';
import { Card, CardHeader } from '../../../ui/Card';
import { ProgressRing } from '../../../ui/Meters';
import { CONTEXT_AGENT, GAPS, OPEN_DECISIONS, RECALL } from './gapsData';

function OpenQuestions() {
  return (
    <Card>
      <CardHeader icon={<CircleHelp size={18} />} title="Still to decide" subtitle="From the graph architecture. FlightDeck runs with a safe default until each one is settled." />
      <ol className="space-y-3">
        {OPEN_DECISIONS.map((d, i) => (
          <li key={d.question} className="rounded-xl border border-line bg-surface-2 p-3">
            <div className="flex items-start gap-2">
              <span className="font-mono text-[12px] font-bold text-muted">{i + 1}.</span>
              <div className="min-w-0">
                <div className="text-[14px] font-bold text-ink">{d.question}</div>
                <p className="text-[12.5px] text-muted">{d.why}</p>
                <p className="mt-1.5 text-[13px] text-ink-2">
                  <Badge tone="accent" className="mr-1.5">
                    Until then
                  </Badge>
                  {d.meanwhile}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Recall() {
  const ok = RECALL.measured >= RECALL.target;
  return (
    <Card>
      <CardHeader icon={<Target size={18} />} title="How we know it works" subtitle={`Give the graph the specs of ${RECALL.requests} finished requests and check whether each context pack names the files and tables the real commit touched.`} />
      <div className="flex flex-wrap items-center gap-5">
        <ProgressRing value={RECALL.measured} size={96} stroke={9} color={ok ? 'var(--good)' : 'var(--warn)'} label={`Context-pack recall ${Math.round(RECALL.measured * 100)}%`}>
          <span className="font-display text-[22px] font-extrabold text-ink">{Math.round(RECALL.measured * 100)}%</span>
        </ProgressRing>
        <div className="min-w-0 flex-1 text-[13.5px] text-ink-2">
          <div className="font-semibold text-ink">
            Recall {Math.round(RECALL.measured * 100)}% · target {Math.round(RECALL.target * 100)}% or more {ok ? '✓' : ''}
          </div>
          <p className="mt-1 text-muted">The misses show which edges are missing. Demo figure: measure it on real TDRF requests during Build.</p>
        </div>
      </div>
    </Card>
  );
}

function ContextAgentCard() {
  const c = CONTEXT_AGENT;
  return (
    <Card accent="var(--memory)">
      <CardHeader icon={<Puzzle size={18} />} title={c.title} subtitle={c.source} actions={<Badge tone="warn">{c.status}</Badge>} />
      <p className="text-[13.5px] text-ink-2">{c.what}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface-2 p-3 text-[13px] text-ink-2">
          <Network size={16} className="mb-1 text-memory" aria-hidden="true" />
          {c.graph}
        </div>
        <div className="rounded-xl border border-line bg-surface-2 p-3 text-[13px] text-ink-2">
          <FileText size={16} className="mb-1 text-platform" aria-hidden="true" />
          {c.summary}
        </div>
      </div>
      <p className="mt-3 flex gap-2 rounded-xl bg-hl px-3 py-2 text-[13px] text-ink">
        <GitMerge size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        {c.fit}
      </p>
    </Card>
  );
}

/** Open questions from the graph design, the defaults FlightDeck uses, and the gaps it fills. */
export function DecisionsGaps() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <OpenQuestions />
        <div className="space-y-4">
          <Card>
            <CardHeader icon={<Puzzle size={18} />} title="Gaps this version fills" subtitle="Things the designs didn’t say yet. Each is now part of FlightDeck; change any you disagree with." />
            <ul className="space-y-2.5">
              {GAPS.map((g) => (
                <li key={g.id} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  <span className="text-[13.5px]">
                    <span className="font-semibold text-ink">{g.title}.</span> <span className="text-ink-2">{g.body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          {DEMO_DATA && <Recall />}
        </div>
      </div>
      <ContextAgentCard />
    </div>
  );
}
