import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreDemoData, setDemoDataForImports } from '../../../test/demoData';
import { serverAgent, serverFloor } from '../../../test/floorFixtures';

/** The first import loads the whole store, which is slow on a busy machine. */
const SLOW_IMPORT_MS = 30_000;

/** The Coding agent's Budget tab on the real floor, in the pipeline owner's seat. Settings sent to the server are kept. */
async function open(): Promise<unknown[]> {
  const sent: unknown[] = [];
  const data = serverFloor({ agents: [serverAgent('coding', { status: 'resting', dailyCeiling: 2000, perJobCap: 500 })] });
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    if (init?.method && init.method !== 'GET') sent.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ success: true, data }), { headers: { 'Content-Type': 'application/json' } });
  });
  setDemoDataForImports(false);
  const { useStore } = await import('../../../store/useStore');
  const { BudgetTab } = await import('./BudgetTab');
  useStore.getState().actions.lockSeat('sam');
  await useStore.getState().actions.refreshFloor();
  const agent = useStore.getState().sim.agents.find((a) => a.id === 'coding');
  if (!agent) throw new Error('The coding agent is not on the floor.');
  render(
    <MemoryRouter>
      <BudgetTab agent={agent} />
    </MemoryRouter>,
  );
  return sent;
}

describe('the daily ceiling on an agent’s Budget tab', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    restoreDemoData();
  });

  it('goes as high as the Budgets screen allows, and saves what was chosen', async () => {
    const sent = await open();
    const slider = screen.getByRole('slider', { name: 'Daily ceiling' });
    expect(slider).toHaveAttribute('max', '5000');
    fireEvent.change(slider, { target: { value: '4000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save limits' }));
    await waitFor(() => expect(sent).toEqual([{ what: 'agent_ceiling', agent: 'coding', daily: 4000, perJob: 500 }]));
  }, SLOW_IMPORT_MS);
});
