import { Gauge, HeartPulse, Loader2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useSuperAdmin } from '../../auth/useAuth';
import { CHECK_NAME, checkLine, releaseView } from '../../domain/deliveryCode';
import type { CheckKind, LiveCheck, LiveRequest } from '../../integrations/deliveryApi';
import { runCheck } from '../../integrations/deliveryCodeApi';
import { useActions, useCan } from '../../store/hooks';
import { Button } from '../../ui/Button';
import { Card, CardHeader } from '../../ui/Card';
import { inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { CheckResult } from './CheckResult';
import type { RequestHandle } from './useDelivery';

const AFTER_PLANS: readonly LiveRequest['stage'][] = ['build', 'release', 'done'];

/** A test takes a while, so it runs next to everything else: the page stays usable, and shows the result when it is in. */
function useCheckRun(id: string, { show, reload }: Pick<RequestHandle, 'show' | 'reload'>): { running: CheckKind | null; run: (kind: CheckKind, target: string) => Promise<void> } {
  const { toast } = useActions();
  const [running, setRunning] = useState<CheckKind | null>(null);
  const run = useCallback(async (kind: CheckKind, target: string) => {
    setRunning(kind);
    const r = await runCheck(id, kind, target);
    setRunning(null);
    if (!r.ok) {
      toast(r.status === 0 ? { tone: 'warn', title: 'No answer from the server', body: 'The test may still have run. The page is checking.' } : { tone: 'bad', title: 'The test did not run', body: r.message });
      return reload();
    }
    show(r.data);
    const newest = r.data.checks.filter((c) => c.kind === kind).sort((a, b) => b.at - a.at)[0];
    if (newest) toast({ tone: newest.passed ? 'good' : 'warn', title: `${CHECK_NAME[kind]} ${newest.passed ? 'passed' : 'failed'}`, body: checkLine(newest) });
  }, [id, reload, show, toast]);
  return { running, run };
}

function RunForm({ r, handle }: { r: LiveRequest; handle: RequestHandle }) {
  const [picked, setPicked] = useState('');
  const { running, run } = useCheckRun(r.id, handle);
  const target = r.checkTargets.includes(picked) ? picked : r.checkTargets[0] ?? '';
  const load = releaseView(r).testPlan?.meta.load;
  const busy = running !== null;
  const icon = (kind: CheckKind, idle: JSX.Element) => (running === kind ? <Loader2 size={14} className="animate-spin" /> : idle);
  return (
    <div className="space-y-2.5" data-testid="checks-run">
      <div className="flex flex-wrap items-center gap-2">
        {r.checkTargets.length > 1 ? (
          <select className={cn(inputClass, 'w-full py-1.5 text-[13px] sm:w-auto!')} aria-label="Test site" value={target} disabled={busy} onChange={(e) => setPicked(e.target.value)} data-testid="check-target">
            {r.checkTargets.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        ) : (
          <span className="min-w-0 text-[13.5px] break-all text-ink-2">On <strong className="text-ink">{target}</strong></span>
        )}
        <Button size="sm" disabled={busy} icon={icon('smoke', <HeartPulse size={14} />)} onClick={() => void run('smoke', target)} data-testid="check-smoke">Run the smoke test</Button>
        <Button size="sm" disabled={busy} icon={icon('load', <Gauge size={14} />)} onClick={() => void run('load', target)} data-testid="check-load">Run the load test</Button>
      </div>
      <p className="text-[12.5px] text-muted" role="status" data-testid="check-status">
        {running ? `The ${CHECK_NAME[running].toLowerCase()} is running. It takes up to half a minute.` : `The smoke test opens each page from the test plan once. The load test sends ${load ? `${load.users} users for ${load.seconds} seconds` : 'several users at once'}.`}
      </p>
    </div>
  );
}

/** The newest of each kind; the rest is history. */
function split(checks: readonly LiveCheck[]): { newest: LiveCheck[]; earlier: LiveCheck[] } {
  const sorted = [...checks].sort((a, b) => b.at - a.at);
  const newest = sorted.filter((c, i) => sorted.findIndex((x) => x.kind === c.kind) === i);
  return { newest, earlier: sorted.filter((c) => !newest.includes(c)) };
}

function Results({ checks }: { checks: readonly LiveCheck[] }) {
  const { newest, earlier } = split(checks);
  if (newest.length === 0) return null;
  return (
    <div data-testid="checks-history">
      <ul className="divide-y divide-line">{newest.map((c) => <CheckResult key={c.id} c={c} />)}</ul>
      {earlier.length > 0 && (
        <details className="border-t border-line pt-2">
          <summary className="cursor-pointer text-[13px] font-semibold text-ink">Earlier runs ({earlier.length})</summary>
          <ul className="divide-y divide-line">{earlier.map((c) => <CheckResult key={c.id} c={c} />)}</ul>
        </details>
      )}
    </div>
  );
}

/** Whether this seat runs tests at all. The server sends an empty list of test sites both to a seat that may not, and when none is set up. */
function useRunsTests(): boolean {
  const developer = useCan('gate.H3');
  const reviewer = useCan('gate.H4');
  const qa = useCan('gate.H5.qa');
  const superAdmin = useSuperAdmin();
  return developer || reviewer || qa || superAdmin;
}

/** Smoke and load tests of a test site, run from FlightDeck's server with the numbers of the test plan. */
export function ChecksPanel({ r, handle }: { r: LiveRequest; handle: RequestHandle }) {
  const mayRun = useRunsTests();
  if (!AFTER_PLANS.includes(r.stage) || (!mayRun && r.checks.length === 0)) return null;
  const noSite = mayRun && r.checkTargets.length === 0;
  const noPlan = mayRun && !noSite && !r.documents.some((d) => d.kind === 'test_plan');
  return (
    <Card data-testid="live-checks">
      <CardHeader title="Smoke and load tests" subtitle="Does the test site answer, and does it stay quick with several people on it?" className="mb-3" />
      <div className="space-y-3">
        {r.can.runChecks && r.checkTargets.length > 0 && <RunForm r={r} handle={handle} />}
        {noSite && <p className="text-[13.5px] text-muted" data-testid="checks-no-site">No test site is set up on the server (CHECK_TARGETS), so these tests can’t run yet.</p>}
        {noPlan && <p className="text-[13.5px] text-muted">This request has no test plan, so there is nothing to run.</p>}
        <Results checks={r.checks} />
      </div>
    </Card>
  );
}
