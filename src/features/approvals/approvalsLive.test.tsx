import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreDemoData, setDemoDataForImports } from '../../test/demoData';
import { serverFloor, serverRequest } from '../../test/floorFixtures';

const ONE = '/api/floor/requests/REQ-1001';

/** The Approvals page on the real floor, in one seat. What goes out to the server is kept. */
async function open(request: Record<string, unknown>, seat: string): Promise<string[]> {
  const sent: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') sent.push(url.replace(ONE, ''));
    const data = url === '/api/floor' ? serverFloor({ requests: [request] }) : { request, names: {} };
    return new Response(JSON.stringify({ success: true, data }), { headers: { 'Content-Type': 'application/json' } });
  });
  setDemoDataForImports(false);
  const { useStore } = await import('../../store/useStore');
  const { ApprovalsPage } = await import('./ApprovalsPage');
  useStore.getState().actions.lockSeat(seat);
  await useStore.getState().actions.refreshFloor();
  render(
    <MemoryRouter initialEntries={['/approvals']}>
      <ApprovalsPage />
    </MemoryRouter>,
  );
  return sent;
}

describe('choosing how to build, on the Approvals page', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    restoreDemoData();
  });

  it.each([
    ['Way B: /agent build', '/build'],
    ['Way A: I’ll build it', '/build-myself'],
  ])('“%s” does what it does on the request’s own page', async (way, path) => {
    const sent = await open(serverRequest({ stepId: 'h3', stepState: 'waiting', branch: 'feature/req-1001-reminders' }), 'farah');
    fireEvent.click(await screen.findByRole('radio', { name: way }));
    // Nobody would get a note written here.
    expect(screen.queryByRole('textbox', { name: /note/i })).toBeNull();
    expect(sent).toEqual([]);
    fireEvent.click(await screen.findByRole('button', { name: `Confirm: ${way}` }));
    await waitFor(() => expect(sent).toEqual([path]));
  });
});
