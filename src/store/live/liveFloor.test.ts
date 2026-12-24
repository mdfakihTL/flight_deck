import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreDemoData, setDemoDataForImports } from '../../test/demoData';
import { serverFloor, serverRequest } from '../../test/floorFixtures';

type Reply = { status?: number; data?: unknown; error?: { code: string; message: string } };
interface Call {
  path: string;
  body: unknown;
  seat: string | undefined;
}

/** A stand-in for FlightDeck's server: each path answers what the test set, and every call is kept. */
function server(routes: Record<string, Reply | (() => Reply)>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = `${init?.method ?? 'GET'} ${url}`;
    calls.push({ path, body: init?.body ? JSON.parse(init.body as string) : undefined, seat: (init?.headers as Record<string, string>)['x-flightdeck-seat'] });
    const found = routes[path];
    const r = (typeof found === 'function' ? found() : found) ?? { status: 404, error: { code: 'not_found', message: `no ${path}` } };
    return new Response(JSON.stringify(r.error ? { success: false, error: r.error } : { success: true, data: r.data }), { status: r.status ?? 200, headers: { 'Content-Type': 'application/json' } });
  });
  return calls;
}

async function live(seat: string | null = 'rohan') {
  setDemoDataForImports(false);
  const { useStore } = await import('../useStore');
  useStore.getState().actions.lockSeat(seat);
  return useStore;
}
const settle = () => vi.waitFor(() => undefined).then(() => new Promise((r) => setTimeout(r, 20)));
const FLOOR = 'GET /api/floor';
const GATE = 'POST /api/floor/requests/REQ-1001/gate';

describe('the store on the real floor', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
    restoreDemoData();
  });

  it('looks at the server and shows what it says', async () => {
    server({ [FLOOR]: { data: serverFloor() } });
    const store = await live();
    expect(store.getState().floor.status).toBe('loading');
    await store.getState().actions.refreshFloor();
    expect(store.getState().sim.requests.map((r) => r.id)).toEqual(['REQ-1001']);
    expect(store.getState().floor).toMatchObject({ status: 'ready', connections: { jira: true } });
  });

  it('says why when the server does not answer, and keeps what was seen before', async () => {
    let up = true;
    server({ [FLOOR]: () => (up ? { data: serverFloor() } : { status: 503, error: { code: 'down', message: 'The server rests.' } }) });
    const store = await live();
    await store.getState().actions.refreshFloor();
    up = false;
    await store.getState().actions.refreshFloor();
    expect(store.getState().floor).toMatchObject({ status: 'ready', reason: 'The server rests.' });
    expect(store.getState().sim.requests).toHaveLength(1);
  });

  it('opens a request again when the seat became known while its answer was on the way', async () => {
    const whole = serverRequest({ title: 'The whole record' });
    let answer: () => void = () => undefined;
    const first = new Promise<void>((r) => { answer = r; });
    let asked = 0;
    vi.stubGlobal('fetch', async (url: string) => {
      asked += url.endsWith('/REQ-1001') ? 1 : 0;
      if (url.endsWith('/REQ-1001') && asked === 1) await first;
      return new Response(JSON.stringify({ success: true, data: url.endsWith('/REQ-1001') ? { request: whole, names: {} } : serverFloor() }), { headers: { 'Content-Type': 'application/json' } });
    });
    const store = await live(null);
    await store.getState().actions.refreshFloor();
    const opening = store.getState().actions.openRequest('REQ-1001');
    store.getState().actions.lockSeat('rohan');
    answer();
    await opening;
    expect(asked).toBe(2);
    expect(store.getState().sim.requests[0].title).toBe('The whole record');
  });

  it('a decision goes out with its gate and the time it opened, and the answer shows at once', async () => {
    const after = serverRequest({ stepId: 'spec', stepState: 'working', status: 'open' });
    const calls = server({ [FLOOR]: { data: serverFloor({ requests: [after] }) }, [GATE]: { data: { request: after, names: {} } } });
    const store = await live();
    const before = serverRequest();
    const { FloorShape } = await import('../../integrations/floorShapes');
    const { mergeFloor } = await import('./mergeFloor');
    store.setState({ sim: mergeFloor(store.getState().sim, FloorShape.parse(serverFloor()), Date.now()) });
    store.getState().actions.decideGate('REQ-1001', 'Open it');
    expect(store.getState().sending).toEqual(['REQ-1001']);
    // A second click while the first is on its way sends nothing.
    store.getState().actions.decideGate('REQ-1001', 'Open it');
    await settle();
    expect(calls.filter((c) => c.path === GATE)).toEqual([{ path: GATE, body: { gate: 'H1', choice: 'Open it', note: '', since: before.stepStartedAt }, seat: undefined }]);
    expect(store.getState().sim.requests[0].stepId).toBe('spec');
    expect(store.getState().toasts.slice(-1)[0]).toMatchObject({ tone: 'good', title: 'H1 passed' });
    expect(store.getState().sending).toEqual([]);
  });

  it('shows the server’s refusal in its own words, and changes nothing here', async () => {
    server({ [FLOOR]: { data: serverFloor() }, [GATE]: { status: 409, error: { code: 'stale', message: 'This gate opened again after you looked.' } } });
    const store = await live();
    await store.getState().actions.refreshFloor();
    store.getState().actions.decideGate('REQ-1001', 'Open it');
    await settle();
    expect(store.getState().toasts.slice(-1)[0]).toMatchObject({ tone: 'warn', body: 'This gate opened again after you looked.' });
    expect(store.getState().sim.requests[0].stepId).toBe('h1');
  });

  it('sends a message once and gives the page its number', async () => {
    const raised = serverRequest({ id: 'REQ-1002', key: 'REQ-1002', stepId: 'intake', stepState: 'working' });
    const calls = server({ 'POST /api/floor/requests': { status: 201, data: { request: raised, names: {} } } });
    const store = await live('asha');
    const id = await store.getState().actions.sendMessage({ text: 'Remind alumni of events', channel: 'gchat', priority: 'normal', projects: [] });
    expect(id).toBe('REQ-1002');
    expect(calls[0].body).toMatchObject({ text: 'Remind alumni of events', dept: 'ops', channel: 'gchat' });
    expect((calls[0].body as { key: string }).key.length).toBeGreaterThan(8);
    expect(store.getState().sim.requests[0].id).toBe('REQ-1002');
  });

  it('the super admin acts in the seat they sit in, and a new seat looks again', async () => {
    const calls = server({ [FLOOR]: { data: serverFloor() } });
    const store = await live(null);
    store.getState().actions.setPersona('farah');
    await settle();
    expect(calls.slice(-1)[0]).toMatchObject({ path: FLOOR, seat: 'farah' });
  });

  it('an answer that began before somebody else sat down is not shown', async () => {
    server({ [FLOOR]: { data: serverFloor() } });
    const store = await live(null);
    const look = store.getState().actions.refreshFloor();
    store.getState().actions.forgetFloor();
    await look;
    expect(store.getState().sim.requests).toEqual([]);
  });

  it('pausing an agent of the pipeline goes to the server; a design is only changed here', async () => {
    const SETTINGS = 'POST /api/floor/settings';
    const calls = server({ [FLOOR]: { data: serverFloor() }, [SETTINGS]: { data: serverFloor({ agents: [{ id: 'coding', status: 'paused', dailyCeiling: 1000, stats: {} }] }) } });
    const store = await live('sam');
    await store.getState().actions.refreshFloor();
    store.getState().actions.setAgentStatus('security', 'paused');
    expect(store.getState().sim.agents.find((a) => a.id === 'security')?.status).toBe('paused');
    expect(calls.some((c) => c.path === SETTINGS)).toBe(false);
    store.getState().actions.setAgentStatus('coding', 'paused');
    await settle();
    expect(calls.find((c) => c.path === SETTINGS)?.body).toEqual({ what: 'agent_paused', agent: 'coding', paused: true });
  });

  it('leaves no request behind in this browser', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    server({ [FLOOR]: { data: serverFloor() } });
    const store = await live();
    await store.getState().actions.refreshFloor();
    vi.advanceTimersByTime(5_000);
    vi.useRealTimers();
    const saved = window.localStorage.getItem('flightdeck:session:live:v2') ?? '';
    expect(saved.length).toBeGreaterThan(10);
    expect(saved).not.toContain('REQ-1001');
  });
});
