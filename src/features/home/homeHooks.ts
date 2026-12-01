import { useMemo } from 'react';
import type { SimState } from '../../domain/engine/state';
import type { RequestItem } from '../../domain/types';
import { usePersona } from '../../store/hooks';
import { inboxFor, isOpenRequest, kpis, type InboxItem, type Kpis } from '../../store/selectors';
import { useStore } from '../../store/useStore';

/** The whole demo state. Changes once a demo tick; keep consumers light. */
export function useSim(): SimState {
  return useStore((s) => s.sim);
}

export function useInbox(): InboxItem[] {
  const sim = useSim();
  const persona = usePersona();
  return useMemo(() => inboxFor(sim, persona), [sim, persona]);
}

export function useKpis(): Kpis {
  const sim = useSim();
  return useMemo(() => kpis(sim), [sim]);
}

/** Requests matching a predicate, open ones first, newest first. */
export function useRequestsWhere(pred: (r: RequestItem) => boolean, deps: unknown[]): RequestItem[] {
  const requests = useStore((s) => s.sim.requests);
  return useMemo(
    () =>
      requests.filter(pred).sort((a, b) => Number(isOpenRequest(b)) - Number(isOpenRequest(a)) || b.createdAt - a.createdAt),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [requests, ...deps],
  );
}

export function greetingFor(hour: number): string {
  if (hour < 5) return 'Working late';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 22) return 'Good evening';
  return 'Working late';
}
