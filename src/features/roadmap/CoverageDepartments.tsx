import { Bot, Moon, UserRound } from 'lucide-react';
import { DEPARTMENTS } from '../../data/org';
import { RECIPE } from '../../domain/pipeline';
import { Card, CardHeader } from '../../ui/Card';
import { deptVar } from '../../ui/colors';
import { COVERAGE, DEPT_PIPELINES, type DeptPipeline } from './roadmapData';

/** Full-SDLC coverage: which stage gets which agent, and who still decides. */
export function CoverageMap() {
  return (
    <Card>
      <CardHeader eyebrow="Full SDLC" title="Every stage gets an agent; a person always decides" subtitle="The jury asked for UX/UI, database, architecture, security and cloud. All are on the roadmap; UX/UI was pulled into Phase 1." />
      <div className="overflow-x-auto">
        <table className="w-full min-w-180 border-separate border-spacing-0 text-[13px]">
          <caption className="sr-only">SDLC stages: who does the work today, Phase 1 and Phase 2 agents, and who decides</caption>
          <thead>
            <tr className="text-left text-[12px] text-muted">
              {['Stage', 'Today', 'Phase 1 agent', 'Phase 2 agent', 'Person who decides'].map((h) => (
                <th key={h} className="border-b border-line px-2.5 py-2 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COVERAGE.map((r) => (
              <tr key={r.stage}>
                <th scope="row" className="border-b border-line px-2.5 py-2 text-left font-bold text-ink">
                  {r.stage}
                </th>
                <td className="border-b border-line px-2.5 py-2 text-muted">{r.today}</td>
                <td className="border-b border-line px-2.5 py-2 text-ink-2">{r.phase1 === '–' ? <span className="text-faint">–</span> : <span className="inline-flex items-center gap-1.5"><Bot size={13} className="text-agent" aria-hidden="true" />{r.phase1}</span>}</td>
                <td className="border-b border-line px-2.5 py-2 text-ink-2">{r.phase2 === '–' ? <span className="text-faint">–</span> : <span className="inline-flex items-center gap-1.5"><Bot size={13} className="text-agent" aria-hidden="true" />{r.phase2}</span>}</td>
                <td className="border-b border-line px-2.5 py-2 text-ink-2">
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound size={13} className="text-person" aria-hidden="true" />
                    {r.decides}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function PipelineCard({ p }: { p: DeptPipeline }) {
  const dept = DEPARTMENTS.find((d) => d.id === p.dept);
  return (
    <Card accent={deptVar(p.dept)}>
      <div className="mb-3 flex flex-wrap items-baseline gap-2">
        <span className="text-[12px] font-bold tracking-widest text-muted uppercase">{dept?.name}</span>
        <h3 className="font-display text-[18px] font-extrabold text-ink">{p.title}</h3>
      </div>
      <ol className="grid gap-2 sm:grid-cols-5">
        {p.steps.map((s) => {
          const label = RECIPE.find((r) => r.id === s.phase)?.label ?? s.phase;
          return (
            <li key={s.phase} className="rounded-xl border border-line bg-surface-2 p-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[12px] font-bold text-ink">{label}</span>
                <span className="flex items-center gap-1 text-muted">
                  {s.night && <Moon size={12} aria-label="Overnight" />}
                  {s.who === 'agent' ? <Bot size={13} className="text-agent" aria-label="Agent" /> : <UserRound size={13} className="text-person" aria-label="Person" />}
                </span>
              </div>
              <p className="mt-1 text-[12px] leading-snug text-ink-2">{s.text}</p>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {p.targets.map((t) => (
          <span key={t} className="rounded-full bg-surface-3 px-2.5 py-0.5 text-[12px] font-semibold text-ink-2">
            {t}
          </span>
        ))}
      </div>
      <p className="mt-2 text-[12.5px] text-muted">{p.note} Measured before it is counted.</p>
    </Card>
  );
}

/** The same recipe — Capture, Prepare, Decide, Do, Check — in Operations and Finance. */
export function DepartmentRecipes() {
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      {DEPT_PIPELINES.map((p) => (
        <PipelineCard key={p.dept} p={p} />
      ))}
    </div>
  );
}
