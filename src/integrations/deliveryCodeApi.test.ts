import { afterEach, describe, expect, it, vi } from 'vitest';
import { serverAlike, serverCrew, serverMember } from '../features/delivery/crewFixtures';
import { serverActivity, serverBuild, serverCard, serverCode, serverCodeFull, serverDetail, serverFindings, serverHidden, serverLoad, serverSmoke } from '../features/delivery/deliveryFixtures';
import { findSimilar, loadCrew } from './crewApi';
import { loadListing, loadRequest } from './deliveryApi';
import { askForCode, decideCode, decideRelease, loadCode, openPull, runCheck, stopCode } from './deliveryCodeApi';

const reply = (data: unknown) => {
  const stub = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { 'content-type': 'application/json' } }));
  vi.stubGlobal('fetch', stub);
  return stub;
};
const without = (from: Record<string, unknown>, ...keys: string[]): Record<string, unknown> => Object.fromEntries(Object.entries(from).filter(([k]) => !keys.includes(k)));

afterEach(() => vi.unstubAllGlobals());

describe('a server that is older or newer than this page', () => {
  it('works without the fields for code, tests and the release', async () => {
    const old = without(serverDetail(), 'toReview', 'duplicateOf', 'code', 'checks', 'checkTargets', 'repository');
    const can = without(old.can as Record<string, unknown>, 'askCode', 'openPull', 'runChecks', 'release');
    reply({ request: { ...old, can } });
    const r = await loadRequest('REQ-1001');
    expect(r.ok && r.data).toMatchObject({ toReview: 0, duplicateOf: null, code: [], checks: [], checkTargets: [], repository: null, can: { askCode: false, openPull: false, runChecks: false, release: false } });
  });

  it('lists cards without them too', async () => {
    reply({ requests: [without(serverCard(), 'toReview', 'duplicateOf')], activity: [], agentsConnected: true, jiraConnected: true, can: { raise: true, seeAll: true } });
    const r = await loadListing();
    expect(r.ok && r.data.requests[0]).toMatchObject({ toReview: 0, duplicateOf: null });
  });

  it('keeps the page when it meets a field, a step or a status it does not know', async () => {
    const steps = serverDetail().lifecycle as object[];
    reply({
      request: serverBuild({
        surprise: { a: 1 }, lifecycle: [...steps, { ...steps[0], stage: 'party' }], code: [serverCode({ extra: true }), serverCode({ version: 2, status: 'dreaming' })],
        checks: [serverSmoke(true), { ...serverSmoke(true), kind: 'penetration' }], activity: [...serverActivity, { ...serverActivity[0], id: 9, to: 'party' }],
      }),
    });
    const r = await loadRequest('REQ-1001');
    if (!r.ok) throw new Error(r.message);
    expect([r.data.lifecycle.length, r.data.code.length, r.data.checks.length, r.data.activity.length]).toEqual([12, 1, 1, 3]);
  });
});

describe('code, tests and the release', () => {
  it('reads the code with its findings, and says nothing of the inside to a seat that does not see it', async () => {
    reply({ request: serverBuild({ code: [serverCode({}, { findings: serverFindings }), serverCode({ ref: 'S2' }, null)] }) });
    const r = await loadRequest('REQ-1001');
    expect(r.ok && r.data.code[0]?.inside?.findings?.security.length).toBe(2);
    expect(r.ok && r.data.code[1]?.inside).toBeNull();
  });

  it('makes a link only of a web address', async () => {
    reply({ request: serverBuild({ code: [serverCode({ pullUrl: 'javascript:alert(1)' }), serverCode({ ref: 'S2', pullUrl: 'https://github.example/pull/7' })] }) });
    const r = await loadRequest('REQ-1001');
    expect(r.ok && r.data.code.map((c) => c.pullUrl)).toEqual([null, 'https://github.example/pull/7']);
  });

  it('reads both kinds of test', async () => {
    reply({ request: serverBuild({ checks: [serverLoad(false), serverSmoke(true)] }) });
    const r = await loadRequest('REQ-1001');
    expect(r.ok && r.data.checks.map((c) => [c.kind, c.passed])).toEqual([['load', false], ['smoke', true]]);
  });

  it('sends each change to its own address', async () => {
    const stub = reply({ request: serverBuild() });
    const since = '2026-12-23T04:00:00.120Z';
    await askForCode('REQ-1001', ['S1', 'S2'], 'Use the old table.');
    await decideCode('REQ-1001', { ref: 'S1', version: 2, approve: false, note: 'No tests.' });
    await stopCode('REQ-1001', 'S1');
    await openPull('REQ-1001', 'S1');
    await runCheck('REQ-1001', 'load', 'https://test.example');
    await decideRelease('REQ-1001', { version: 2, approve: false, note: 'It is slow.', reopen: ['S1'], since: Date.parse(since) });
    const sent = stub.mock.calls.map(([url, init]) => [url.replace('/api/delivery/requests/REQ-1001/', ''), JSON.parse(String(init?.body))]);
    expect(sent).toEqual([
      ['code', { refs: ['S1', 'S2'], note: 'Use the old table.' }],
      ['code/decide', { ref: 'S1', version: 2, approve: false, note: 'No tests.' }],
      ['code/stop', { ref: 'S1' }],
      ['code/pull', { ref: 'S1' }],
      ['check', { kind: 'load', target: 'https://test.example' }],
      ['release', { version: 2, approve: false, note: 'It is slow.', reopen: ['S1'], since }],
    ]);
  });

  it('gets the files on their own, with the hidden tests only where the server sends them', async () => {
    const stub = reply(serverCodeFull());
    const plain = await loadCode('REQ-1001', 'S1', 1);
    expect(stub.mock.calls[0]?.[0]).toBe('/api/delivery/requests/REQ-1001/code/S1/1');
    expect(plain.ok && [plain.data.files.length, plain.data.hiddenResults]).toEqual([2, null]);
    reply(serverCodeFull([serverHidden, { odd: true }]));
    const qa = await loadCode('REQ-1001', 'S1', 1);
    expect(qa.ok && qa.data.hiddenResults).toMatchObject([{ test: 'T1', verdict: 'not_met' }]);
  });
});

describe('the orchestrator and earlier requests', () => {
  it('reads the crew, and keeps a warning of a kind it does not know', async () => {
    reply(serverCrew({ agents: [serverMember('flightdeck-poa', 'POA'), { id: 'half' }], watch: [{ kind: 'weather', request: 'REQ-1', title: 'Rain', text: 'It rains.', since: '2026-12-23T04:00:00.000Z' }] }));
    const r = await loadCrew();
    expect(r.ok && [r.data.agents.length, r.data.watch[0]?.kind]).toEqual([1, 'other']);
  });

  it('asks for requests like this one', async () => {
    const stub = reply({ similar: [serverAlike({ mayOpen: false, askedByName: '' })] });
    const r = await findSimilar('Event reminders', '');
    expect(stub.mock.calls[0]?.[0]).toBe('/api/delivery/similar');
    expect(r.ok && r.data.similar[0]).toMatchObject({ id: 'REQ-1001', mayOpen: false, askedByName: '' });
  });
});
