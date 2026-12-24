import { CloudOff, Loader2, PlugZap, RotateCcw } from 'lucide-react';
import { useEffect } from 'react';
import { DEMO_DATA } from '../config/demoData';
import type { RequestItem } from '../domain/types';
import { useStore } from '../store/useStore';
import { Button } from '../ui/Button';

const BUSY_MS = 4_000;
const CALM_MS = 20_000;
/** The seat was only just known, or it changed: what was asked for before that is not shown, so ask again at once. */
const AGAIN_MS = 50;

/** An agent is on it right now, so something new may be there any moment. */
const isBusy = (r: RequestItem): boolean => r.stepState === 'readback' || (r.stepState === 'working' && !r.live?.byHand);

/** Demo data off: keeps every screen in step with FlightDeck's server while the page is in sight. */
export function FloorSync() {
  const refresh = useStore((s) => s.actions.refreshFloor);
  useEffect(() => {
    if (DEMO_DATA) return undefined;
    let timer: number | undefined;
    let left = false;
    let busy = false;
    let looking = false;
    const nothingYet = (): boolean => useStore.getState().floor.status === 'loading';
    const planNext = (): void => {
      window.clearTimeout(timer);
      if (!left) timer = window.setTimeout(() => void look(), nothingYet() ? AGAIN_MS : busy ? BUSY_MS : CALM_MS);
    };
    const look = async (): Promise<void> => {
      window.clearTimeout(timer);
      if (document.visibilityState !== 'visible') return; // looks again as soon as the page is in sight
      looking = true;
      await refresh().finally(() => {
        looking = false;
      });
      planNext();
    };
    // Somebody just gave an agent something to do: do not sit out the calm wait first.
    const unwatch = useStore.subscribe((s) => {
      const now = s.sim.requests.some(isBusy);
      if (s.floor.status === 'loading' && !looking) return planNext();
      if (now === busy) return;
      busy = now;
      planNext();
    });
    const back = (): void => {
      if (document.visibilityState === 'visible') void look();
    };
    void look();
    document.addEventListener('visibilitychange', back);
    window.addEventListener('focus', back);
    return () => {
      left = true;
      unwatch();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('focus', back);
    };
  }, [refresh]);
  return null;
}

/** Only when something is wrong with the link to the server, or nothing came from it yet. */
export function FloorNotice() {
  const floor = useStore((s) => s.floor);
  const refresh = useStore((s) => s.actions.refreshFloor);
  if (DEMO_DATA) return null;
  if (floor.status === 'loading') {
    return <p className="mb-4 flex items-center gap-2 text-[13.5px] text-muted" role="status"><Loader2 size={15} className="animate-spin" aria-hidden="true" /> Asking FlightDeck’s server…</p>;
  }
  if (floor.reason) {
    return (
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--warn)_50%,transparent)] bg-[color-mix(in_srgb,var(--warn)_9%,var(--surface))] px-4 py-3" role="alert">
        <CloudOff size={18} className="shrink-0 text-warn-ink" aria-hidden="true" />
        <span className="min-w-0 flex-1 basis-60 text-[13.5px] text-ink">{floor.reason}{floor.status === 'ready' && ' What you see may be a little old.'}</span>
        <Button size="sm" icon={<RotateCcw size={14} />} onClick={() => void refresh()}>Try again</Button>
      </div>
    );
  }
  if (floor.connections && !floor.connections.agents) {
    return (
      <p className="mb-5 flex items-start gap-2 rounded-2xl border border-line bg-surface-2 px-4 py-3 text-[13.5px] text-ink-2" role="note">
        <PlugZap size={17} className="mt-0.5 shrink-0 text-warn-ink" aria-hidden="true" />
        The agents are not connected: Open WebUI is not set up on FlightDeck’s server. Requests wait where they are until it is.
      </p>
    );
  }
  return null;
}
