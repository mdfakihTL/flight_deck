import { EyeOff, FlaskConical, ShieldCheck, Stamp } from 'lucide-react';
import { useMemo } from 'react';
import { usePersona } from '../../../store/hooks';
import { isOpenRequest } from '../../../store/selectors';
import { useStore } from '../../../store/useStore';
import { Kbd } from '../../../ui/Layout';
import { useRequestsWhere } from '../homeHooks';
import { MiniStat, Panel, RequestList } from './shared';

/** QA: sign-offs (H5), tests running, and the hidden tests only this lane can see. */
export function QaPanel() {
  const persona = usePersona();
  const signOff = useRequestsWhere((r) => isOpenRequest(r) && r.stepId === 'h5' && r.stepState === 'waiting' && !r.approvals.some((a) => a.signatureKey === 'qa'), []);
  const testing = useRequestsWhere((r) => isOpenRequest(r) && r.stepId === 'test', []);
  const requests = useStore((s) => s.sim.requests);
  const hidden = useMemo(() => requests.filter((r) => r.artifacts.some((a) => a.kind === 'hidden_tests')).length, [requests]);
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <Panel icon={<Stamp size={18} />} eyebrow="H5 · QA" title="Ready for your sign-off" subtitle="Evidence for every run is in the case file. The requester accepts too." to="/approvals" toLabel="Sign">
        <RequestList items={signOff} empty="Nothing waiting for QA sign-off." />
      </Panel>
      <Panel icon={<FlaskConical size={18} />} eyebrow="Test lane" title="In testing now" subtitle="Ask for a run any time after dev." to="/requests" toLabel="Requests">
        <RequestList items={testing} empty="Nothing in testing right now." limit={3} />
        <p className="mt-3 text-[12.5px] text-muted">
          In a case file, type <Kbd>/agent test smoke</Kbd>, <Kbd>/agent test load</Kbd> or <Kbd>/agent test all</Kbd>.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <MiniStat label="Hidden test suites you own" value={hidden} hint={`${persona.name.split(' ')[0]}’s lane only`} />
          <div className="flex items-start gap-2 rounded-xl border-2 border-dashed border-[color-mix(in_srgb,var(--wall)_45%,transparent)] px-3 py-2.5 text-[12px] text-ink-2">
            <EyeOff size={15} className="mt-0.5 shrink-0 text-wall" aria-hidden="true" />
            Builders and the Coding agent never see these, so code can’t be written just to pass them.
          </div>
        </div>
      </Panel>
    </div>
  );
}

/** Security: proof that safeguards fired, and blocked actions. */
export function SecurityPanel() {
  const audit = useStore((s) => s.sim.audit);
  const { fired, blocked, byControl } = useMemo(() => {
    const f = audit.filter((a) => a.control);
    const counts = f.reduce<Record<string, number>>((m, a) => ({ ...m, [a.control as string]: (m[a.control as string] ?? 0) + 1 }), {});
    return { fired: f, blocked: audit.filter((a) => a.result === 'blocked'), byControl: counts };
  }, [audit]);
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <Panel icon={<ShieldCheck size={18} />} eyebrow="Evidence" title="Safeguards that fired" subtitle="Each one is logged: evidence of reasonable safeguards if the Board ever asks (E8)." to="/audit" toLabel="Black box">
        <div className="mb-3 flex flex-wrap gap-2">
          {Object.entries(byControl).map(([c, n]) => (
            <MiniStat key={c} label={controlName(c)} value={n} />
          ))}
        </div>
        <ul className="space-y-1.5">
          {fired.slice(0, 4).map((a) => (
            <li key={a.id} className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-[12.5px] text-ink-2">
              <span className="mr-1.5 rounded bg-[color-mix(in_srgb,var(--good)_18%,transparent)] px-1.5 font-mono text-[11px] font-bold text-good-ink">{a.control}</span>
              {a.action}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel icon={<ShieldCheck size={18} />} eyebrow="Walls and levels" title="Blocked, as designed" subtitle="Self-approvals, wall crossings and unknown commands stop here." to="/audit" toLabel="Black box">
        <ul className="space-y-1.5">
          {blocked.slice(0, 5).map((a) => (
            <li key={a.id} className="rounded-xl border border-dashed border-[color-mix(in_srgb,var(--wall)_45%,transparent)] px-3 py-2 text-[12.5px] text-ink-2">
              <span className="font-semibold text-ink">{a.action}</span>
              {a.detail && <span className="block text-muted">{a.detail}</span>}
            </li>
          ))}
          {blocked.length === 0 && <li className="text-[13px] text-muted">Nothing blocked yet.</li>}
        </ul>
      </Panel>
    </div>
  );
}

function controlName(c: string): string {
  const names: Record<string, string> = {
    E1: 'E1 · removed at intake',
    E3: 'E3 · caught in the scan',
    E8: 'E8 · evidence kept',
    E9: 'E9 · breach alert',
  };
  return names[c] ?? c;
}
