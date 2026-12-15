import { ArrowRight, Check, FileText, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TechReveal } from '../../components/RoleHints';
import type { TeamBuild } from '../../domain/teamAgents';
import { useStore } from '../../store/useStore';
import { AgentAvatar } from '../../ui/Avatar';
import { LinkButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { StatusBadge } from './StatusBadge';

function Fills({ build }: { build: TeamBuild }) {
  const agents = useStore((s) => s.sim.agents);
  return (
    <ul className="space-y-2">
      {build.fills.map((f) => {
        const a = agents.find((x) => x.id === f.agentId);
        return (
          <li key={f.agentId}>
            <Link to={`/crew/agents/${f.agentId}`} className="group flex items-start gap-2.5 rounded-xl border border-line bg-surface-2 p-2.5 hover:border-line-2">
              {a && <AgentAvatar agent={a} size="sm" />}
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-bold text-ink">{a ? `${a.name} agent` : f.agentId}</span>
                <span className="block text-[12.5px] text-ink-2">{f.how}</span>
              </span>
              <ArrowRight size={14} className="mt-1 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Flow({ build }: { build: TeamBuild }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {build.flow.map((f, i) => (
        <li key={f.step} className="flex gap-2.5 rounded-xl border border-line p-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-[12px] font-bold text-ink">{i + 1}</span>
          <span className="min-w-0">
            <span className="block text-[13px] font-bold text-ink">{f.step}</span>
            <span className="block text-[12.5px] text-muted">{f.detail}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function CanCannot({ build }: { build: TeamBuild }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="rounded-xl border border-[color-mix(in_srgb,var(--good)_35%,transparent)] p-3">
        <div className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-good-ink">It can</div>
        <ul className="space-y-1">
          {build.can.map((c) => (
            <li key={c} className="flex gap-2 text-[13px] text-ink-2">
              <Check size={14} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />
              {c}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] p-3">
        <div className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-bad-ink">It cannot</div>
        <ul className="space-y-1">
          {build.cannot.map((c) => (
            <li key={c} className="flex gap-2 text-[13px] text-ink-2">
              <X size={14} className="mt-0.5 shrink-0 text-bad" aria-hidden="true" />
              {c}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Gates({ build }: { build: TeamBuild }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-115 text-left text-[13px]">
        <thead className="bg-surface-2 text-[12px] text-muted">
          <tr>
            <th className="px-3 py-2 font-semibold">Their gate</th>
            <th className="px-3 py-2 font-semibold">In FlightDeck</th>
          </tr>
        </thead>
        <tbody>
          {build.gates.map((g) => (
            <tr key={g.theirs} className="border-t border-line">
              <td className="px-3 py-2 font-semibold text-ink">{g.theirs}</td>
              <td className="px-3 py-2 text-ink-2">{g.ours}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const H = ({ children }: { children: string }) => <h4 className="mt-5 mb-2 text-[12px] font-bold uppercase tracking-widest text-faint">{children}</h4>;

export function BuildCard({ build }: { build: TeamBuild }) {
  return (
    <Card id={`build-${build.id}`} tabIndex={-1} className="scroll-mt-24 outline-none">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-[21px] font-extrabold leading-tight text-ink">{build.name}</h3>
            <StatusBadge status={build.status} />
          </div>
          <p className="mt-1 max-w-[80ch] text-[14.5px] text-ink-2">{build.what}</p>
          <p className="mt-1.5 max-w-[80ch] text-[13px] text-muted">{build.statusNote}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2 py-1 text-[12px] text-muted">
          <FileText size={13} />
          {build.source.url ? (
            <a href={build.source.url} target="_blank" rel="noreferrer" className="font-semibold text-accent hover:underline">
              {build.source.title}
            </a>
          ) : (
            <span title={build.source.file}>{build.source.title}</span>
          )}
        </span>
      </div>

      {build.walkthrough && (
        <LinkButton to={build.walkthrough} variant="primary" size="sm" className="mt-3" iconRight={<ArrowRight size={14} />}>
          Walk through one run
        </LinkButton>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {build.numbers.map((n) => (
          <span key={n.label} className="rounded-lg bg-surface-3 px-2.5 py-1 text-[12.5px] text-ink-2">
            <b className="text-ink">{n.value}</b> · {n.label}
          </span>
        ))}
      </div>

      <div className="mt-2 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <H>How it works</H>
          <Flow build={build} />
          <H>What it can and cannot do</H>
          <CanCannot build={build} />
        </div>
        <div>
          <H>Where it fits in FlightDeck</H>
          <Fills build={build} />
          <H>Its gates, our gates</H>
          <Gates build={build} />
        </div>
      </div>

      <TechReveal className="mt-4" label="Runs on, limits and owner decisions">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl bg-surface-2 p-3">
            <div className="mb-1 text-[12px] font-bold text-muted">Runs on</div>
            {build.runsOn.map((r) => (
              <div key={r.label} className="text-[12.5px] text-ink-2">
                <b className="text-ink">{r.label}:</b> {r.value}
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-surface-2 p-3">
            <div className="mb-1 text-[12px] font-bold text-muted">Known limits</div>
            <ul className="list-disc pl-4 text-[12.5px] text-ink-2">
              {build.limits.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl bg-surface-2 p-3">
            <div className="mb-1 text-[12px] font-bold text-muted">Decisions for its owner</div>
            <ul className="list-disc pl-4 text-[12.5px] text-ink-2">
              {build.ownerDecisions.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        </div>
      </TechReveal>
    </Card>
  );
}
