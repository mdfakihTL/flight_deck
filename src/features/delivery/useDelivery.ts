import { useCallback, useEffect, useRef, useState } from 'react';
import { lookAgainAfterFailure, lookAgainIn } from '../../domain/delivery';
import type { ApiResult } from '../../integrations/api';
import { loadListing, loadRequest, type LiveListing, type LiveRequest } from '../../integrations/deliveryApi';
import { useActions } from '../../store/hooks';

export type Loaded<T> = { status: 'loading' } | { status: 'failed'; reason: string } | { status: 'ready'; data: T; /** The last look failed; this is what was seen before. */ stale: boolean };

export interface Looking<T> {
  load: Loaded<T>;
  reload: () => void;
  /** Shows what a change sent back, without waiting for the next look. */
  show: (data: T) => void;
}

/** Gone, or not this person's to see: looking again changes nothing. Anything else may pass. */
const final = (status: number): boolean => status === 401 || status === 403 || status === 404;

/**
 * Something on FlightDeck's server, looked at again while the page is open and in sight. One look at a time;
 * a late answer never overwrites a newer one, and a passing failure keeps what was on screen. Once the page is
 * left, nothing more is asked, also when an answer to something it sent comes in after that.
 */
export function useLooking<T>(read: (signal: AbortSignal) => Promise<ApiResult<T>>, every: (data: T) => number): Looking<T> {
  const [load, setLoad] = useState<Loaded<T>>({ status: 'loading' });
  const timer = useRef<number | undefined>(undefined);
  const out = useRef<AbortController | null>(null);
  const failures = useRef(0);
  const look = useRef<() => void>(() => undefined);
  const here = useRef(false);

  const later = useCallback((ms: number) => {
    window.clearTimeout(timer.current);
    if (!here.current) return;
    timer.current = window.setTimeout(() => {
      if (document.visibilityState === 'visible') look.current();
      else later(ms);
    }, ms);
  }, []);

  const show = useCallback((data: T) => {
    if (!here.current) return;
    out.current?.abort(); // A look sent before this change would bring back the old state.
    failures.current = 0;
    setLoad({ status: 'ready', data, stale: false });
    later(every(data));
  }, [every, later]);

  const now = useCallback(async () => {
    if (!here.current) return;
    window.clearTimeout(timer.current);
    out.current?.abort();
    const mine = new AbortController();
    out.current = mine;
    const r = await read(mine.signal);
    if (mine.signal.aborted) return;
    if (r.ok) return show(r.data);
    failures.current += 1;
    setLoad((prev) => (prev.status === 'ready' && !final(r.status) ? { ...prev, stale: true } : { status: 'failed', reason: r.message }));
    if (!final(r.status)) later(lookAgainAfterFailure(failures.current));
  }, [later, read, show]);

  useEffect(() => {
    here.current = true;
    look.current = () => void now();
    setLoad({ status: 'loading' });
    void now();
    return () => {
      here.current = false;
      window.clearTimeout(timer.current);
      out.current?.abort();
    };
  }, [now]);

  return { load, reload: () => void now(), show };
}

const LIST_MS = 20_000;
const listEvery = (): number => LIST_MS;

export const useListing = (): Looking<LiveListing> => useLooking(loadListing, listEvery);

interface Said {
  title: string;
  body?: string;
}

export interface RequestHandle extends Looking<LiveRequest> {
  /** A change this page made is still on its way. */
  sending: boolean;
  /** Sends one change. The server's answer is what the page then shows; a refusal is shown in its own words. */
  send: (call: () => Promise<ApiResult<LiveRequest>>, done?: Said | ((r: LiveRequest) => Said)) => Promise<boolean>;
}

export function useLiveRequest(id: string): RequestHandle {
  const { toast } = useActions();
  const [sending, setSending] = useState(false);
  const busy = useRef(false);
  const read = useCallback((signal: AbortSignal) => loadRequest(id, signal), [id]);
  const looking = useLooking(read, lookAgainIn);
  const { reload, show } = looking;

  const send = useCallback<RequestHandle['send']>(async (call, done) => {
    if (busy.current) return false;
    busy.current = true;
    setSending(true);
    const r = await call();
    busy.current = false;
    setSending(false);
    if (r.ok) {
      show(r.data);
      if (done) toast({ tone: 'good', ...(typeof done === 'function' ? done(r.data) : done) });
      return true;
    }
    // Cut off, not refused: it may have arrived, so the page looks before anyone sends it twice.
    toast(r.status === 0 ? { tone: 'warn', title: 'No answer from the server', body: 'It may still have arrived. The page is checking.' } : { tone: 'bad', title: 'That did not go through', body: r.message });
    reload();
    return false;
  }, [reload, show, toast]);

  return { ...looking, sending, send };
}
