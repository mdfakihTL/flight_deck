import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fmtDayTime } from '../../domain/time';
import { restoreDemoData, setDemoDataForImports } from '../../test/demoData';
import { serverFloor, serverMessage, serverRequest } from '../../test/floorFixtures';

/** Stopped in step 11, at a time the server sent. */
const AT = 1_798_092_766_000;
const REASON = 'Stopped by Farah Siddiqui: repo not present';
const stopped = (over: Record<string, unknown> = {}) =>
  serverRequest({ stepId: 'test', status: 'not_taken', stepState: 'done', outcome: 'Stopped', stepStartedAt: AT, messages: [serverMessage(1), serverMessage(2, { type: 'ACK', to: 'asha', text: REASON, at: AT })], ...over }, { canStop: false, canReopen: true });

async function show(page: 'detail' | 'list' | 'home', request: Record<string, unknown>, depth: 'simple' | 'expert' = 'simple'): Promise<void> {
  vi.stubGlobal('fetch', async (url: string) => new Response(JSON.stringify({ success: true, data: url === '/api/floor' ? serverFloor({ requests: [request] }) : { request, names: {} } }), { headers: { 'Content-Type': 'application/json' } }));
  setDemoDataForImports(false);
  const { useStore } = await import('../../store/useStore');
  const { RequestDetailPage } = await import('./RequestDetailPage');
  const { RequestsPage } = await import('./RequestsPage');
  const { SimpleHome } = await import('../home/SimpleHome');
  useStore.getState().actions.lockSeat('asha');
  useStore.getState().actions.setDepth(depth);
  await useStore.getState().actions.refreshFloor();
  render(
    <MemoryRouter initialEntries={[{ detail: '/requests/REQ-1001', list: '/requests', home: '/' }[page]]}>
      <Routes>
        <Route path="/" element={<SimpleHome />} />
        <Route path="/requests" element={<RequestsPage />} />
        <Route path="/requests/:id" element={<RequestDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('a stopped request', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    restoreDemoData();
  });

  it('is never shown as live: it stands where it stopped, with the time and the reason', async () => {
    await show('detail', stopped());
    const stages = await screen.findByRole('list', { name: 'Milestones' });
    const [asked, , built, tested, live] = within(stages).getAllByRole('listitem');
    expect(within(tested).getByText('stopped here')).toBeInTheDocument();
    expect(asked.dataset.state).toBe('done');
    expect(built.dataset.state).toBe('done');
    expect(tested.dataset.state).toBe('ended');
    expect(live.dataset.state).toBe('todo');
    expect(screen.getByText('Stopped at stage 4 of 5 · Test in dev, promote to UAT')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'This request was stopped' })).toBeInTheDocument();
    const facts = screen.getByRole('group', { name: 'How it ended' });
    for (const text of [fmtDayTime(AT), 'Step 11 of 15: Test in dev, promote to UAT', REASON]) expect(within(facts).getByText(text)).toBeInTheDocument();
    expect(screen.queryByText(/has landed|^Done$|Everyone involved was told|When it lands/)).toBeNull();
    expect(screen.queryByText('Not taken up')).toBeNull();
  });

  it('nor in the list of all fifteen steps', async () => {
    await show('detail', stopped(), 'expert');
    expect(await screen.findByText('Stopped at step 11 of 15: Test in dev, promote to UAT')).toBeInTheDocument();
    expect(screen.getByText('stopped here')).toBeInTheDocument();
    expect(screen.queryByText('Landed')).toBeNull();
    expect(document.querySelectorAll('li[data-state="done"]')).toHaveLength(10);
    expect(document.querySelectorAll('li[data-state="todo"]')).toHaveLength(4);
  });

  it('nor on the board and on Home', async () => {
    await show('list', stopped());
    expect(await screen.findByText('Stopped at step 11 of 15')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Stopped at step 11 of 15: Test in dev, promote to UAT' })).toBeInTheDocument();
    cleanup();
    await show('home', stopped());
    expect(await screen.findByText(`Stopped at step 11 of 15, ${fmtDayTime(AT)}`)).toBeInTheDocument();
    expect(screen.queryByText(/Delivered|Not taken/)).toBeNull();
  });

  it('while one that was released still lands', async () => {
    await show('detail', stopped({ stepId: 'close', status: 'closed', outcome: 'Released and closed' }));
    const stages = await screen.findByRole('list', { name: 'Milestones' });
    expect(within(stages).getAllByRole('listitem').map((li) => li.dataset.state)).toEqual(['done', 'done', 'done', 'done', 'done']);
    expect(screen.getByRole('heading', { name: 'This request has landed' })).toBeInTheDocument();
  });

  it('and one that was merged with another stands where that was decided', async () => {
    await show('detail', stopped({ stepId: 'h1', status: 'closed', outcome: 'Merged with REQ-1002' }));
    expect(await screen.findByText('Closed at stage 2 of 5 · Triage')).toBeInTheDocument();
    expect(screen.getByText('ended here')).toBeInTheDocument();
    expect(screen.getByText('Merged with REQ-1002')).toBeInTheDocument();
  });

  it('and nothing is ticked when the server does not say where that was', async () => {
    const merged = stopped({ stepId: 'close', status: 'closed', outcome: 'Merged with REQ-1002' });
    await show('detail', merged);
    const stages = await screen.findByRole('list', { name: 'Milestones' });
    expect(within(stages).getAllByRole('listitem').map((li) => li.dataset.state)).toEqual(['todo', 'todo', 'todo', 'todo', 'todo']);
    expect(within(screen.getByRole('group', { name: 'How it ended' })).queryByText('Where')).toBeNull();
    cleanup();
    await show('detail', merged, 'expert');
    await screen.findByText('Merged with REQ-1002');
    expect(document.querySelectorAll('li[data-state="todo"]')).toHaveLength(15);
    cleanup();
    await show('list', merged);
    expect(await screen.findByRole('img', { name: 'Closed' })).toBeInTheDocument();
  });
});
