import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreDemoData, setDemoDataForImports } from '../test/demoData';
import { serverFloor, serverRequest } from '../test/floorFixtures';

describe('keeping in step with the server', () => {
  let request: Record<string, unknown>;
  let looks = 0;
  beforeEach(() => {
    window.localStorage.clear();
    looks = 0;
    request = serverRequest();
    vi.stubGlobal('fetch', async (url: string) => {
      if (url === '/api/floor') looks += 1;
      const data = url === '/api/floor' ? serverFloor({ requests: [request] }) : { request, names: {} };
      return new Response(JSON.stringify({ success: true, data }), { headers: { 'Content-Type': 'application/json' } });
    });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.localStorage.clear();
    restoreDemoData();
  });

  async function start() {
    setDemoDataForImports(false);
    const { useStore } = await import('../store/useStore');
    const { FloorSync } = await import('./FloorSync');
    useStore.getState().actions.lockSeat('rohan');
    vi.useFakeTimers();
    render(<FloorSync />);
    await vi.advanceTimersByTimeAsync(50);
    return useStore;
  }

  it('looks rarely while people think, and often while an agent works', async () => {
    const store = await start();
    expect(looks).toBe(1);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(looks).toBe(1);
    request = serverRequest({ stepId: 'spec', stepState: 'working' });
    store.getState().actions.decideGate('REQ-1001', 'Open it');
    await vi.advanceTimersByTimeAsync(100);
    const after = looks;
    await vi.advanceTimersByTimeAsync(4_200);
    expect(looks).toBe(after + 1);
  });

  it('looks again at once when the seat is only known after the first look began, as at every sign-in', async () => {
    setDemoDataForImports(false);
    const { useStore } = await import('../store/useStore');
    const { FloorSync } = await import('./FloorSync');
    vi.useFakeTimers();
    render(<FloorSync />);
    useStore.getState().actions.lockSeat('rohan');
    await vi.advanceTimersByTimeAsync(200);
    expect(useStore.getState().floor.status).toBe('ready');
    expect(useStore.getState().sim.requests).toHaveLength(1);
    expect(looks).toBe(2);
  });

  it('does not look while the page is out of sight, and looks at once when it is back', async () => {
    await start();
    const sight = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(looks).toBe(1);
    sight.mockReturnValue('visible');
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(50);
    expect(looks).toBe(2);
  });
});
