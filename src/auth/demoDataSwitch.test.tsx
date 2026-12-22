import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreDemoData, setDemoDataForImports } from '../test/demoData';

const adopt = vi.fn<(on: boolean) => boolean>();
vi.mock('../config/demoData', async (original) => ({ ...(await original<object>()), adoptDemoData: (on: boolean) => adopt(on) }));

const TOKEN = `fd_${'a'.repeat(43)}`;
const SAM = { id: 9, username: 'sam', displayName: 'Sam', role: 'admin', personaId: 'sam', superAdmin: false };
const BOSS = { id: 12, username: 'superadmin', displayName: 'Super admin', role: 'super_admin', personaId: null, superAdmin: true };
const future = () => new Date(Date.now() + 3_600_000).toISOString();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const ok = (data: unknown) => json({ success: true, data });

async function app() {
  const { useAuth } = await import('./useAuth');
  const { DemoDataSwitch } = await import('./DemoDataSwitch');
  return { useAuth, DemoDataSwitch };
}

beforeEach(() => {
  adopt.mockReset().mockReturnValue(false);
  setDemoDataForImports(false);
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.removeItem('flightdeck:auth');
  restoreDemoData();
});

describe('the demo data switch in the account menu', () => {
  it('is not there for a seat, not even the pipeline owner', async () => {
    const { useAuth, DemoDataSwitch } = await app();
    act(() => useAuth.setState({ status: 'signedIn', user: SAM }));
    render(<DemoDataSwitch />);
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('lets the super admin turn it on: the server is told first, then this page follows', async () => {
    const { useAuth, DemoDataSwitch } = await app();
    act(() => useAuth.setState({ status: 'signedIn', user: BOSS }));
    adopt.mockReturnValue(true);
    const fetchStub = vi.fn(async (url: string) => (url.includes('/api/admin/') ? ok({ settings: { demoData: true } }) : ok({ status: 'ok' })));
    vi.stubGlobal('fetch', fetchStub);
    render(<DemoDataSwitch />);
    const sw = screen.getByRole('switch', { name: 'Demo data for everyone' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(sw);
    await waitFor(() => expect(adopt).toHaveBeenCalledWith(true));
    const call = fetchStub.mock.calls.find(([url]) => url === '/api/admin/demo-data') as unknown as [string, RequestInit];
    expect(call[1].method).toBe('POST');
    expect(JSON.parse(String(call[1].body))).toEqual({ on: true });
  });

  it('says why when the server refuses, and changes nothing', async () => {
    const { useAuth, DemoDataSwitch } = await app();
    act(() => useAuth.setState({ status: 'signedIn', user: BOSS }));
    vi.stubGlobal('fetch', vi.fn(async () => json({ success: false, error: { code: 'forbidden', message: 'Only the super admin can do this.' } }, 403)));
    render(<DemoDataSwitch />);
    fireEvent.click(screen.getByRole('switch'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only the super admin can do this.');
    expect(adopt).not.toHaveBeenCalled();
    expect(screen.getByRole('switch')).toBeEnabled();
  });
});

describe('signing in with the server’s setting', () => {
  it('holds every screen back while the page loads again for a new setting', async () => {
    const { useAuth } = await app();
    adopt.mockReturnValue(true);
    vi.stubGlobal('fetch', vi.fn(async () => ok({ token: TOKEN, expiresAt: future(), user: SAM, settings: { demoData: true } })));
    expect(await useAuth.getState().actions.signIn('sam', 'pw-pw-pw-pw')).toBe(true);
    expect(adopt).toHaveBeenCalledWith(true);
    expect(useAuth.getState()).toMatchObject({ status: 'checking', user: null });
    await useAuth.getState().actions.restore();
    expect(useAuth.getState()).toMatchObject({ status: 'checking', user: null });
  });

  it('reads an older server that sends no setting as "off"', async () => {
    const { useAuth } = await app();
    vi.stubGlobal('fetch', vi.fn(async () => ok({ token: TOKEN, expiresAt: future(), user: SAM })));
    await useAuth.getState().actions.signIn('sam', 'pw-pw-pw-pw');
    expect(adopt).toHaveBeenCalledWith(false);
    expect(useAuth.getState().status).toBe('signedIn');
  });
});
