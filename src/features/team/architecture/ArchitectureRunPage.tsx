import { ArrowLeft, ArrowRight, Check, ExternalLink, FileText, Inbox, ListChecks, Lock, MessagesSquare, Network, Send, ShieldCheck, Ticket } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '../../../ui/Badge';
import { Button, LinkButton } from '../../../ui/Button';
import { Card, CardHeader } from '../../../ui/Card';
import { cn } from '../../../ui/cn';
import { PageHeader } from '../../../ui/Layout';
import {
  ALL_QUESTIONS, ASSUMPTIONS, JIRA_TICKETS, LIVE_APP, OPEN_QUESTIONS, REQUEST, ROUNDS, SECTIONS, STANDARDS, WAYS_IN, type Way,
} from './runData';

/**
 * The Architecture Agent's run, step by step, on made-up data (its own SkillPath worked example).
 * The readback gate works the same way as in the real agent: nothing is written until it is confirmed.
 */

const STEPS = [
  { id: 'in', label: 'Request in', icon: Inbox },
  { id: 'interview', label: 'Interview', icon: MessagesSquare },
  { id: 'readback', label: 'Readback', icon: ListChecks },
  { id: 'doc', label: 'Document', icon: FileText },
  { id: 'handoff', label: 'Hand off', icon: Send },
] as const;

type Picks = Record<string, number>;

const defaultPicks = (): Picks => Object.fromEntries(ALL_QUESTIONS.map((q) => [q.id, q.picked]));
const TOTAL_STANDARDS = STANDARDS.reduce((n, s) => n + s.met, 0);

function StepBar({ step, confirmed, onPick }: { step: number; confirmed: boolean; onPick: (i: number) => void }) {
  return (
    <ol className="mb-5 grid grid-cols-5 gap-2" aria-label="Steps of the run">
      {STEPS.map((s, i) => {
        const locked = i > 2 && !confirmed;
        const I = locked ? Lock : s.icon;
        return (
          <li key={s.id}>
            <button
              type="button"
              disabled={locked}
              onClick={() => onPick(i)}
              aria-current={i === step ? 'step' : undefined}
              title={locked ? 'Locked until the readback is confirmed' : s.label}
              className={cn(
                'flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                i === step ? 'border-accent bg-accent-soft text-ink' : 'border-line bg-surface text-ink-2 hover:border-line-2',
              )}
            >
              <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px]', i < step ? 'bg-good text-white' : 'bg-surface-3')}>
                {i < step ? <Check size={13} /> : <I size={13} />}
              </span>
              <span className="truncate">{s.label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function RequestIn({ way, setWay }: { way: Way; setWay: (w: Way) => void }) {
  const chosen = WAYS_IN.find((w) => w.id === way)!;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Four ways in" subtitle="Every way starts the same run. Retrying the same request id returns the same run." icon={<Inbox size={17} />} />
        <div className="grid gap-2 sm:grid-cols-2">
          {WAYS_IN.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setWay(w.id)}
              aria-pressed={w.id === way}
              className={cn('rounded-xl border p-3 text-left', w.id === way ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-2')}
            >
              <div className="text-[13.5px] font-bold text-ink">{w.label}</div>
              <div className="mt-0.5 text-[12.5px] text-muted">{w.how}</div>
            </button>
          ))}
        </div>
        <div className="mt-3 rounded-lg bg-surface-2 px-3 py-2 font-mono text-[12px] text-ink-2">{chosen.endpoint}</div>
      </Card>
      <Card>
        <CardHeader eyebrow={REQUEST.key} title={REQUEST.project} subtitle={REQUEST.summary} icon={<Network size={17} />} />
        <div className="mb-2 text-[12px] font-bold uppercase tracking-widest text-faint">Digest</div>
        <ul className="space-y-1.5">
          {REQUEST.facts.map((f) => (
            <li key={f.text} className="flex items-start gap-2 text-[13px] text-ink-2">
              <Badge tone={f.tag === 'stated' ? 'neutral' : 'warn'}>{f.tag}</Badge>
              <span className="pt-0.5">{f.text}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] text-muted">
          Triage against the 28-decision catalogue: <b className="text-ink">{REQUEST.settled}</b> answered by the requirements or a default,{' '}
          <b className="text-ink">{REQUEST.toAsk}</b> to ask. The 62 mandatory standards are never asked.
        </p>
      </Card>
    </div>
  );
}

function Interview({ round, setRound, picks, setPick }: { round: number; setRound: (r: number) => void; picks: Picks; setPick: (id: string, i: number) => void }) {
  const r = ROUNDS[round];
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Interview rounds">
        {ROUNDS.map((x, i) => (
          <button
            key={x.title}
            type="button"
            role="tab"
            aria-selected={i === round}
            onClick={() => setRound(i)}
            className={cn('rounded-full border px-3 py-1 text-[13px] font-semibold', i === round ? 'border-accent bg-accent-soft text-ink' : 'border-line text-ink-2 hover:border-line-2')}
          >
            Round {i + 1} · {x.title}
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {r.questions.map((q) => {
          const pick = picks[q.id];
          return (
            <Card key={q.id}>
              <div className="flex items-center gap-2">
                <Badge tone="memory">{q.decision}</Badge>
                <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">{q.topic}</span>
              </div>
              <div className="mt-2 text-[14px] font-bold text-ink">{q.ask}</div>
              <div className="mt-2 space-y-1.5" role="radiogroup" aria-label={q.ask}>
                {q.options.map((o, i) => (
                  <button
                    key={o}
                    type="button"
                    role="radio"
                    aria-checked={pick === i}
                    onClick={() => setPick(q.id, i)}
                    className={cn('flex w-full items-start gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[13px]', pick === i ? 'border-accent bg-accent-soft text-ink' : 'border-line text-ink-2 hover:border-line-2')}
                  >
                    <span className="font-mono text-[12px] text-muted">{i + 1}.</span>
                    <span className="flex-1">
                      {o}
                      {i === 0 && <span className="ml-1.5 text-[11.5px] font-bold text-good-ink">(Recommended)</span>}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[12.5px] text-muted">{q.why}</p>
              {pick !== 0 && (
                <p className="mt-2 rounded-lg bg-surface-2 px-2.5 py-1.5 text-[12.5px] text-ink-2">
                  <b className="text-ink">Agent:</b> {q.picked === pick && q.agentNote ? q.agentNote : 'Accepted and recorded in the decision log with the reason.'}
                </p>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function Readback({ picks, confirmed, onConfirm }: { picks: Picks; confirmed: boolean; onConfirm: () => void }) {
  const overrides = ALL_QUESTIONS.filter((q) => picks[q.id] !== 0).length;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Card padded={false} className="overflow-x-auto">
        <table className="w-full min-w-120 text-left text-[13px]">
          <thead className="bg-surface-2 text-[12px] text-muted">
            <tr>
              <th className="px-4 py-2.5 font-semibold">#</th>
              <th className="px-4 py-2.5 font-semibold">Decision</th>
              <th className="px-4 py-2.5 font-semibold">Choice</th>
              <th className="px-4 py-2.5 font-semibold">Decided by</th>
            </tr>
          </thead>
          <tbody>
            {ALL_QUESTIONS.map((q, i) => (
              <tr key={q.id} className="border-t border-line align-top">
                <td className="px-4 py-2 font-mono text-muted">{i + 1}</td>
                <td className="px-4 py-2 font-semibold text-ink">{q.topic}</td>
                <td className="px-4 py-2 text-ink-2">{q.options[picks[q.id]]}</td>
                <td className="px-4 py-2 whitespace-nowrap text-ink-2">{picks[q.id] === 0 ? 'developer' : 'developer (override)'}</td>
              </tr>
            ))}
            <tr className="border-t border-line">
              <td className="px-4 py-2 font-mono text-muted">—</td>
              <td className="px-4 py-2 font-semibold text-ink" colSpan={2}>
                {REQUEST.settled} other decisions
              </td>
              <td className="px-4 py-2 text-ink-2">requirements / default</td>
            </tr>
          </tbody>
        </table>
      </Card>
      <div className="space-y-4">
        <Card>
          <div className="text-[12px] font-bold uppercase tracking-widest text-faint">Assumptions</div>
          <ul className="mt-1.5 list-disc pl-4 text-[13px] text-ink-2">
            {ASSUMPTIONS.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          <div className="mt-3 text-[12px] font-bold uppercase tracking-widest text-faint">Open questions</div>
          <ul className="mt-1.5 list-disc pl-4 text-[13px] text-ink-2">
            {OPEN_QUESTIONS.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Card>
        <Card accent="var(--person)">
          <div className="flex items-center gap-2 text-[14px] font-bold text-ink">
            <Lock size={15} /> The readback gate
          </div>
          <p className="mt-1 text-[13px] text-muted">
            The agent’s write tool is refused in code until a person confirms. {overrides > 0 ? `${overrides} decision${overrides > 1 ? 's' : ''} differ from the recommendation and carry a reason.` : 'Every decision follows the recommendation.'}
          </p>
          <Button className="mt-3 w-full" variant={confirmed ? 'good' : 'primary'} icon={<Check size={15} />} onClick={onConfirm} disabled={confirmed}>
            {confirmed ? 'Confirmed: writing the document' : 'Write the architecture doc'}
          </Button>
        </Card>
      </div>
    </div>
  );
}

function Document() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="19 sections, Mermaid diagrams included" subtitle="Plus a JSON twin (architecture@1) for other agents, converted by plain code." icon={<FileText size={17} />} />
        <ol className="grid gap-x-4 gap-y-1 text-[13px] text-ink-2 sm:grid-cols-2">
          {SECTIONS.map((s, i) => (
            <li key={s} className="flex gap-2">
              <span className="w-6 shrink-0 text-right font-mono text-muted">§{i + 1}</span>
              <span className={cn(i === 17 && 'font-bold text-ink')}>{s}</span>
            </li>
          ))}
        </ol>
      </Card>
      <Card>
        <CardHeader
          title={`§18: ${TOTAL_STANDARDS} of 62 mandatory standards met`}
          subtitle="The app refuses to save a document whose table misses one, or has an exception without a reason and an approver."
          icon={<ShieldCheck size={17} />}
        />
        <ul className="space-y-2">
          {STANDARDS.map((s) => (
            <li key={s.family} className="flex items-center gap-3 text-[13px]">
              <span className="w-10 font-mono font-bold text-ink">{s.family}</span>
              <span className="w-44 truncate text-ink-2">{s.name}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
                <span className="block h-full rounded-full bg-good" style={{ width: '100%' }} />
              </span>
              <span className="w-14 text-right font-mono text-muted">{s.met}/{s.met}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12.5px] text-muted">No exceptions in this run. A production-affecting exception would go to L4 in FlightDeck.</p>
      </Card>
    </div>
  );
}

function HandOff() {
  const counts = useMemo(() => JIRA_TICKETS.reduce<Record<string, number>>((m, t) => ({ ...m, [t.type]: (m[t.type] ?? 0) + 1 }), {}), []);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader
          title="Jira hand-off"
          subtitle={`${counts.Epic} Epic, ${counts.Story} Stories (one per new component), ${counts.Task} Tasks. Deterministic: no model call. Open questions are flagged on the Epic, never ticketed.`}
          icon={<Ticket size={17} />}
        />
        <ul className="space-y-1">
          {JIRA_TICKETS.map((t) => (
            <li key={t.ref} className={cn('flex items-center gap-2 rounded-lg border border-line px-2.5 py-1.5 text-[13px]', t.type !== 'Epic' && 'ml-4')}>
              <Badge tone={t.type === 'Epic' ? 'person' : t.type === 'Story' ? 'good' : 'neutral'}>{t.type}</Badge>
              <span className="font-mono text-[12px] text-muted">{t.ref}</span>
              <span className="min-w-0 flex-1 truncate text-ink-2">{t.summary}</span>
            </li>
          ))}
        </ul>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader title="Back to POA (Track C)" subtitle="A webhook tells POA; the C6 result can be fetched at any point of the run." icon={<Send size={17} />} />
          <pre className="overflow-x-auto rounded-lg bg-surface-2 p-3 font-mono text-[12px] leading-relaxed text-ink-2">{`GET /api/session/{id}/result
{
  "schema": "tdrf/c6-architecture-result@0.1-draft",
  "request_id": "${REQUEST.key}",
  "track": "C",
  "status": "completed",
  "decision_log": [ …19 rows ],
  "standards_compliance": {
    "total": 62, "met": ${TOTAL_STANDARDS}, "exception": 0
  },
  "cost": { "total_tokens": …, "usd": … },
  "gate": {
    "id": null,
    "approver_role": "architect or tech lead",
    "state": "pending_approval"
  }
}`}</pre>
        </Card>
        <Card accent="var(--person)">
          <div className="text-[14px] font-bold text-ink">Next: H2, the tech lead signs</div>
          <p className="mt-1 text-[13px] text-muted">The agent never approves its own design. The approval is recorded on the run, and POA reads it from the result’s gate.</p>
        </Card>
      </div>
    </div>
  );
}

export function ArchitectureRunPage() {
  const [step, setStep] = useState(0);
  const [way, setWay] = useState<Way>('tdrf');
  const [round, setRound] = useState(0);
  const [picks, setPicks] = useState<Picks>(defaultPicks);
  const [confirmed, setConfirmed] = useState(false);

  const setPick = (id: string, i: number) => {
    setPicks((p) => ({ ...p, [id]: i }));
    setConfirmed(false); // a changed answer needs a fresh readback
  };
  const canNext = step < STEPS.length - 1 && (step < 2 || confirmed);
  const next = () => {
    if (step === 1 && round < ROUNDS.length - 1) return setRound(round + 1);
    if (canNext) setStep(step + 1);
  };

  return (
    <>
      <PageHeader
        eyebrow="Team agents"
        icon={<Network size={14} />}
        title="Architecture Agent: one run, step by step"
        showTitle
        lede="A replay of the agent’s own SkillPath example on made-up data: how a request arrives, the interview with the recommended option first, the readback gate, the document with its 62-standard check, and the hand-off to POA and the Jira agent."
        actions={
          <>
            <LinkButton to="/team" variant="ghost" icon={<ArrowLeft size={15} />}>
              Team agents
            </LinkButton>
            <a href={LIVE_APP} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl border border-line-2 bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-2">
              Open the live agent <ExternalLink size={14} />
            </a>
          </>
        }
      />
      <StepBar step={step} confirmed={confirmed} onPick={setStep} />

      {step === 0 && <RequestIn way={way} setWay={setWay} />}
      {step === 1 && <Interview round={round} setRound={setRound} picks={picks} setPick={setPick} />}
      {step === 2 && (
        <Readback
          picks={picks}
          confirmed={confirmed}
          onConfirm={() => {
            setConfirmed(true);
            setStep(3);
          }}
        />
      )}
      {step === 3 && <Document />}
      {step === 4 && <HandOff />}

      <div className="mt-5 flex items-center justify-between">
        <Button variant="ghost" icon={<ArrowLeft size={15} />} disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </Button>
        {step === 2 && !confirmed ? (
          <span className="text-[13px] text-muted">Confirm the readback to go on.</span>
        ) : (
          <Button variant="primary" iconRight={<ArrowRight size={15} />} disabled={!canNext && !(step === 1 && round < ROUNDS.length - 1)} onClick={next}>
            {step === 1 && round < ROUNDS.length - 1 ? `Round ${round + 2}` : 'Next'}
          </Button>
        )}
      </div>
    </>
  );
}
