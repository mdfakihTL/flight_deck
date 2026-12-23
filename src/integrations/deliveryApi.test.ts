import { afterEach, describe, expect, it, vi } from 'vitest';
import { serverActivity, serverCard, serverDetail } from '../features/delivery/deliveryFixtures';
import { setApiToken } from './api';
import { downloadDocument, loadListing, loadRequest } from './deliveryApi';

const reply = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })));

afterEach(() => {
  vi.unstubAllGlobals();
  setApiToken(null);
});

describe('reading live requests', () => {
  it('turns times into numbers', async () => {
    reply({ success: true, data: { request: serverDetail() } });
    const r = await loadRequest('REQ-1001');
    expect(r.ok && r.data.createdAt).toBe(Date.parse('2026-12-23T04:00:00.000Z'));
  });

  it('drops one odd row and keeps the rest', async () => {
    reply({ success: true, data: { requests: [serverCard(), { id: 7 }], activity: [...serverActivity, null], agentsConnected: true, jiraConnected: false, can: { raise: true, seeAll: true } } });
    const r = await loadListing();
    expect(r.ok && [r.data.requests.length, r.data.activity.length]).toEqual([1, 2]);
  });

  it('says so plainly when the answer is not one it knows', async () => {
    reply({ success: true, data: { request: { id: 'REQ-1001' } } });
    expect(await loadRequest('REQ-1001')).toMatchObject({ ok: false, code: 'unexpected_answer' });
  });

  it('never takes a link that is not a web address', async () => {
    reply({ success: true, data: { requests: [serverCard({ jira: { key: 'FDT-1', url: 'not a url' } })], activity: [], agentsConnected: true, jiraConnected: true, can: { raise: true, seeAll: true } } });
    const r = await loadListing();
    expect(r.ok && r.data.requests).toEqual([]);
  });
});

describe('downloading a document', () => {
  it('sends the sign-in along and hands back the file', async () => {
    setApiToken('fd_test');
    const fetchStub = vi.fn(async (_url: string, _init?: RequestInit) => new Response('PK', { status: 200 }));
    vi.stubGlobal('fetch', fetchStub);
    const r = await downloadDocument('REQ-1001', 'brd', 2, 'docx');
    expect(r.ok && r.data.size).toBe(2);
    const [url, init] = fetchStub.mock.calls[0] ?? [];
    expect(url).toBe('/api/delivery/requests/REQ-1001/documents/brd/2/file?format=docx');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer fd_test');
  });

  it('says why it could not', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    expect(await downloadDocument('REQ-1001', 'brd', 9, 'md')).toMatchObject({ ok: false, status: 404 });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    expect(await downloadDocument('REQ-1001', 'brd', 9, 'md')).toMatchObject({ ok: false, code: 'unreachable' });
  });
});
