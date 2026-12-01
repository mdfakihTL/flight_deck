import { ArrowRight, Check, Lightbulb, Lock, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AUTO_FIXES, ALWAYS_ON, commandById } from '../../data/commands';
import { PROJECTS } from '../../data/org';
import { scoreCatalogCommand } from '../../domain/levels';
import type { AutoFix, Env } from '../../domain/types';
import { LevelBadge } from '../../components/badges';
import { NeedRole } from '../../components/RoleHints';
import { useActions, useCan, usePersona } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Card } from '../../ui/Card';
import { Tabs, Toggle } from '../../ui/Controls';
import { Tip } from '../../ui/Layout';

const ENVS: { id: Env; label: string; plain: string }[] = [
  { id: 'dev', label: 'dev', plain: 'Development' },
  { id: 'uat', label: 'uat', plain: 'UAT' },
  { id: 'master', label: 'master', plain: 'Production' },
];

function LevelEffect({ fix }: { fix: AutoFix }) {
  const cmd = commandById(fix.commandId);
  if (!cmd) return null;
  const off = scoreCatalogCommand(cmd, false).level;
  const on = scoreCatalogCommand(cmd, true).level;
  if (off === on) {
    return (
      <Tip text="This action only drafts or files; it never changes a running system, so it needs no approval either way.">
        <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
          <LevelBadge level={off} /> always
        </span>
      </Tip>
    );
  }
  return (
    <Tip text={`Switched off, the agent must ask (L${off}). Switched on, it acts and tells, with an Undo (L${on}).`}>
      <span className="inline-flex items-center gap-1">
        <LevelBadge level={off} />
        <ArrowRight size={12} className="text-muted" aria-hidden="true" />
        <LevelBadge level={on} />
      </span>
    </Tip>
  );
}

function SwitchControl({ project, fix, env }: { project: string; fix: AutoFix; env: Env }) {
  const on = useStore((s) => s.sim.switches[project]?.[fix.id]?.[env] ?? false);
  const { toggleSwitch } = useActions();
  const canProd = useCan('switches.prod');
  const canNon = useCan('switches.nonProd');
  const allowed = env === 'master' ? canProd : canNon;
  const label = `${fix.label} · ${project} · ${env}`;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Toggle size="sm" checked={on} disabled={!allowed} label={label} tone={env === 'master' ? 'warn' : 'accent'} onChange={(v) => toggleSwitch(project, fix.id, env, v)} />
      {!allowed && (
        <Tip text={env === 'master' ? 'Production switches need the manager: they turn an L3 action into L1.' : 'Tech leads, managers and the pipeline owner set dev and UAT switches.'}>
          <Lock size={12} className="text-faint" aria-label="Locked for your role" />
        </Tip>
      )}
    </span>
  );
}

/** Phone layout: one block per fix, the three environments side by side. */
function SwitchList({ project }: { project: string }) {
  return (
    <ul className="space-y-3 md:hidden">
      {AUTO_FIXES.map((f) => (
        <li key={f.id} className="rounded-xl border border-line p-3">
          <div className="text-[13.5px] font-semibold text-ink">{f.label}</div>
          <div className="mt-0.5 inline-flex items-center gap-1 text-[12px] text-muted">
            <Undo2 size={12} aria-hidden="true" /> Undo: {f.undo}
          </div>
          <div className="mt-2">
            <LevelEffect fix={f} />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {ENVS.map((e) => (
              <div key={e.id} className="flex flex-col items-center gap-1 rounded-lg bg-surface-2 py-2">
                <span className="text-[11.5px] font-semibold text-muted">{e.plain}</span>
                <SwitchControl project={project} fix={f} env={e.id} />
              </div>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ManagerHint({ project, onShow }: { project: string; onShow: () => void }) {
  const persona = usePersona();
  const off = useStore((s) => s.sim.switches.fees_api?.rollback_smoke?.master === false);
  if (persona.role !== 'manager' || !off) return null;
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[color-mix(in_srgb,var(--warn)_45%,transparent)] bg-[color-mix(in_srgb,var(--warn)_8%,var(--surface))] px-3 py-2 text-[13px] text-ink-2">
      <Lightbulb size={15} className="text-warn-ink" aria-hidden="true" />
      <span className="flex-1">
        <b className="text-ink">Fees API</b> has production auto-rollback off. Switching it on turns “roll production back” from L3 (ask you) into L1 (do it, tell you, Undo).
      </span>
      {project !== 'fees_api' && (
        <button type="button" onClick={onShow} className="rounded-md px-2 py-0.5 text-[12.5px] font-semibold text-accent hover:bg-accent-soft">
          Show Fees API
        </button>
      )}
    </div>
  );
}

/** Watch and self-heal: each automatic fix is a switch per action, project and environment. */
export function Switchboard() {
  const switches = useStore((s) => s.sim.switches);
  const projects = useMemo(() => Object.keys(switches), [switches]);
  const [project, setProject] = useState(projects.includes('fees_api') ? 'fees_api' : projects[0] ?? '');
  const canProd = useCan('switches.prod');
  const canNon = useCan('switches.nonProd');
  const name = (id: string) => PROJECTS.find((p) => p.id === id)?.name ?? id;
  const prodOn = (id: string) => AUTO_FIXES.filter((f) => switches[id]?.[f.id]?.master).length;
  return (
    <Card padded={false}>
      <div className="border-b border-line px-5 pt-4">
        <p className="max-w-[78ch] text-[13.5px] text-muted">
          There is no on-call rota. When a switch is on, the agent fixes it at once and the developer and QA hear on Google Chat with an Undo. When it’s off, the agent gathers the evidence, proposes a fix and waits for a person. The number on each project is how many fixes are on for production.
        </p>
        <Tabs
          className="mt-3"
          value={project}
          onChange={setProject}
          tabs={projects.map((p) => ({ id: p, label: name(p), count: prodOn(p) }))}
        />
      </div>
      <div className="p-4">
        <ManagerHint project={project} onShow={() => setProject('fees_api')} />
        {!canProd && <NeedRole className="mb-3" permission="switches.prod" why={canNon ? 'You can set dev and UAT switches. Production switches need the manager.' : 'Changing switches needs a tech lead, a manager or the pipeline owner.'} />}
        <SwitchList project={project} />
        <div className="relative hidden overflow-x-auto md:block">
          <table className="w-full min-w-180 border-separate border-spacing-0 text-left">
            <caption className="sr-only">Automatic fixes for {name(project)}</caption>
            <thead>
              <tr className="text-[12px] font-semibold text-muted">
                <th className="px-3 py-2">Automatic fix</th>
                <th className="px-3 py-2">Approval</th>
                {ENVS.map((e) => (
                  <th key={e.id} className="px-3 py-2 text-center">
                    <span className="font-mono">{e.label}</span>
                    <span className="block text-[11px] font-normal text-faint">{e.plain}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {AUTO_FIXES.map((f) => (
                <tr key={f.id} className="align-middle hover:bg-surface-2/60">
                  <td className="border-t border-line px-3 py-2.5">
                    <div className="text-[13.5px] font-semibold text-ink">{f.label}</div>
                    <div className="mt-0.5 inline-flex items-center gap-1 text-[12px] text-muted">
                      <Undo2 size={12} aria-hidden="true" /> Undo: {f.undo}
                    </div>
                  </td>
                  <td className="border-t border-line px-3 py-2.5">
                    <LevelEffect fix={f} />
                  </td>
                  {ENVS.map((e) => (
                    <td key={e.id} className="border-t border-line px-3 py-2.5 text-center">
                      <SwitchControl project={project} fix={f} env={e.id} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 rounded-xl border border-line bg-surface-2/70 p-3">
          <div className="mb-1.5 text-[12px] font-bold uppercase tracking-widest text-faint">Always on for the pipeline itself</div>
          <ul className="grid gap-1.5 sm:grid-cols-3">
            {ALWAYS_ON.map((a) => (
              <li key={a} className="flex items-start gap-2 text-[13px] text-ink-2">
                <Check size={14} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />
                {a}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-muted">These go to the pipeline owner, not to developers.</p>
        </div>
      </div>
    </Card>
  );
}
