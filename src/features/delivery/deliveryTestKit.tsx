import { act, render, type RenderResult } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { useStore } from '../../store/useStore';
import type { Role } from '../../domain/types';
import { LiveRequestPage } from './LiveRequestPage';
import { LiveRequestsPage } from './LiveRequestsPage';
import { NewLiveRequestPage } from './NewLiveRequestPage';
import { OrchestratorPage } from './OrchestratorPage';
import { PLAYABLE } from '../../data/people';

/** For the tests of the live request screens: a stand-in for the server, and the pages on their own addresses. */

export const ONE = '/api/delivery/requests/REQ-1001';
export const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export type Reply = Record<string, unknown> | object | { fail: number; code: string; message: string };
export interface Sent {
  url: string;
  body: unknown;
}

const isRefusal = (r: Reply): r is { fail: number; code: string; message: string } => 'fail' in r;

/** Each address with what it answers. What the page posted is kept. */
export function server(replies: Record<string, Reply | (() => Reply | Promise<Reply>)>): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') sent.push({ url, body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body });
    const found = replies[`${init?.method ?? 'GET'} ${url}`];
    if (!found) return json({ success: true, data: { status: 'ok' } });
    const r: Reply = typeof found === 'function' ? await (found as () => Reply | Promise<Reply>)() : found;
    return isRefusal(r) ? json({ success: false, error: { code: r.code, message: r.message } }, r.fail) : json({ success: true, data: r });
  }));
  return sent;
}

export const at = (path: string): RenderResult =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/delivery" element={<LiveRequestsPage />} />
        <Route path="/delivery/new" element={<NewLiveRequestPage />} />
        <Route path="/delivery/crew" element={<OrchestratorPage />} />
        <Route path="/delivery/:id" element={<LiveRequestPage />} />
      </Routes>
    </MemoryRouter>,
  );

export const setDepth = (depth: 'simple' | 'expert'): void => act(() => useStore.setState((s) => ({ prefs: { ...s.prefs, depth } })));
/** Sit in the seat of someone with this role. */
export const setSeat = (role: Role): void => act(() => useStore.setState({ personaId: PLAYABLE.find((p) => p.role === role)?.id ?? PLAYABLE[0].id }));
export const toastSays = (text: string | RegExp): boolean => useStore.getState().toasts.some((t) => [t.title, t.body ?? ''].some((w) => (typeof text === 'string' ? w === text : text.test(w))));
