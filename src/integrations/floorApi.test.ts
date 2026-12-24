import { afterEach, describe, expect, it, vi } from 'vitest';
import { serverFloor, serverRequest } from '../test/floorFixtures';
import * as api from './floorApi';

const answer = (data: unknown, status = 200) => new Response(JSON.stringify(status < 400 ? { success: true, data } : { success: false, error: data }), { status, headers: { 'Content-Type': 'application/json' } });
const stub = (res: () => Response) => {
  const f = vi.fn(async (_url: string, _init?: RequestInit) => res());
  vi.stubGlobal('fetch', f);
  return f;
};
const sent = (f: ReturnType<typeof stub>) => {
  const [url, init] = f.mock.calls.slice(-1)[0] ?? [];
  return { url, headers: init?.headers as Record<string, string>, body: init?.body ? (JSON.parse(init.body as string) as unknown) : undefined };
};

describe('the real floor’s API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    api.setFloorSeat(() => null);
  });

  it('reads the floor, and an odd request is dropped instead of blanking the page', async () => {
    stub(() => answer(serverFloor({ requests: [serverRequest(), { id: 'REQ-1002', stepId: 'nowhere' }, 'nonsense'] })));
    const r = await api.loadFloor();
    expect(r.ok && r.data.requests.map((x) => x.id)).toEqual(['REQ-1001']);
    expect(r.ok && r.data.connections.jira).toBe(true);
  });

  it('keeps only web addresses as links', async () => {
    stub(() => answer({ request: serverRequest({ jiraKeys: ['FDT-1'] }, { jiraUrls: { 'FDT-1': 'javascript:alert(1)' }, pullUrl: 'https://github.com/x/y/pull/1' }), names: {} }));
    const r = await api.loadRequest('REQ-1001');
    expect(r.ok && [r.data.request.live?.jiraUrls, r.data.request.live?.pullUrl]).toEqual([{}, 'https://github.com/x/y/pull/1']);
  });

  it('says a floor it does not understand, rather than showing half of it', async () => {
    stub(() => answer({ hello: 'there' }));
    expect(await api.loadFloor()).toMatchObject({ ok: false, code: 'unexpected_answer' });
  });

  it('the super admin says in which seat they act; everybody else sends none', async () => {
    const f = stub(() => answer({ request: serverRequest(), names: {} }));
    await api.answerAgent('REQ-1001', 'Only email', 5);
    expect(sent(f).headers['x-flightdeck-seat']).toBeUndefined();
    api.setFloorSeat(() => 'farah');
    await api.signGate('REQ-1001', { gate: 'H2', choice: 'Approve', note: '', since: 7 });
    expect(sent(f)).toMatchObject({ url: '/api/floor/requests/REQ-1001/gate', headers: { 'x-flightdeck-seat': 'farah' }, body: { gate: 'H2', choice: 'Approve', note: '', since: 7 } });
  });

  it('passes the server’s own words on when it refuses', async () => {
    stub(() => answer({ code: 'own_work', message: 'You built this.' }, 403));
    expect(await api.confirmBuild('REQ-1001')).toMatchObject({ ok: false, status: 403, code: 'own_work', message: 'You built this.' });
  });
});
