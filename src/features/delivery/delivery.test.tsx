import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../store/useStore';
import { serverActivity, serverCard, serverDetail, serverDoc, serverQuestion, serverStory } from './deliveryFixtures';
import { JiraLinkPage } from './JiraLinkPage';
import { LiveRequestPage } from './LiveRequestPage';
import { LiveRequestsPage } from './LiveRequestsPage';
import { NewLiveRequestPage } from './NewLiveRequestPage';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
type Reply = Record<string, unknown> | { fail: number; code: string; message: string };
interface Sent { url: string; body: unknown }

/** The server: each address with what it answers. What the page posted is kept. */
function server(replies: Record<string, Reply | (() => Reply)>): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') sent.push({ url, body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body });
    const found = replies[`${init?.method ?? 'GET'} ${url}`];
    if (!found) return json({ success: true, data: { status: 'ok' } });
    const r = typeof found === 'function' ? found() : found;
    return 'fail' in r ? json({ success: false, error: { code: r.code, message: r.message } }, r.fail as number) : json({ success: true, data: r });
  }));
  return sent;
}
const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/delivery" element={<LiveRequestsPage />} />
        <Route path="/delivery/new" element={<NewLiveRequestPage />} />
        <Route path="/delivery/:id" element={<LiveRequestPage />} />
        <Route path="/jira-link" element={<JiraLinkPage />} />
      </Routes>
    </MemoryRouter>,
  );
const setDepth = (depth: 'simple' | 'expert') => act(() => useStore.setState((s) => ({ prefs: { ...s.prefs, depth } })));
const ONE = '/api/delivery/requests/REQ-1001';
const listing = (over: Record<string, unknown> = {}) => ({ requests: [], activity: [], agentsConnected: true, jiraConnected: true, can: { raise: true, seeAll: false }, ...over });

afterEach(() => {
  vi.unstubAllGlobals();
  setDepth('simple');
});

describe('one live request', () => {
  it('shows its lifecycle, who it waits for, its documents and what happened, with Jira marked', async () => {
    server({ [`GET ${ONE}`]: { request: serverDetail() } });
    at('/delivery/REQ-1001');
    await screen.findByTestId('live-request');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Event reminders for alumni');
    const steps = screen.getAllByTestId('life-step');
    expect(steps).toHaveLength(12);
    expect(steps.map((s) => s.getAttribute('data-state')).slice(0, 4)).toEqual(['done', 'done', 'now', 'next']);
    expect(screen.getByTestId('lifecycle')).toHaveTextContent('1 min with agents, 2 min waiting for people');
    expect(screen.getByTestId('live-who')).toHaveTextContent('A product owner, not the person who asked');
    expect(screen.getAllByTestId('live-doc').map((d) => d.getAttribute('data-kind'))).toEqual(['brd', 'mockup']);
    const lines = screen.getAllByTestId('activity-line');
    expect(lines.map((l) => l.getAttribute('data-kind'))).toEqual(['wrote', 'raised']);
    expect(lines[1]).toHaveTextContent('in Jira');
    expect(within(screen.getByTestId('live-facts')).getByTestId('jira-link')).toHaveAttribute('href', 'https://jira.example/browse/FDT-1');
    for (const id of ['live-approve', 'live-cancel', 'live-hold', 'live-change', 'life-table']) expect(screen.queryByTestId(id), id).toBeNull();
  });

  it('Expert view adds the step table and every agent job with the memory it had', async () => {
    setDepth('expert');
    server({ [`GET ${ONE}`]: { request: serverDetail() } });
    at('/delivery/REQ-1001');
    expect(await screen.findByTestId('life-table')).toHaveTextContent('Approve the BRD');
    expect(screen.getByTestId('agent-runs')).toHaveTextContent('The events table exists.');
  });

  it('approves the version on screen, and asks for the reason before sending changes', async () => {
    const sent = server({ [`GET ${ONE}`]: { request: serverDetail({ yourTurn: true }, { decide: true }) }, [`POST ${ONE}/decide`]: { request: serverDetail({ stage: 'interview' }) } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('live-pick-changes'));
    fireEvent.click(screen.getByTestId('live-changes'));
    expect(screen.getByRole('alert')).toHaveTextContent('Say what to change');
    expect(sent).toEqual([]);
    fireEvent.click(screen.getByTestId('live-pick-approve'));
    fireEvent.click(screen.getByTestId('live-approve'));
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/decide`, body: { doc: 'brd', version: 1, approve: true, note: '' } }]));
    await waitFor(() => expect(screen.queryByTestId('live-approve')).toBeNull());
  });

  it('says so when the approver decides against POA on whether a design is needed', async () => {
    const sent = server({ [`GET ${ONE}`]: { request: serverDetail({ yourTurn: true }, { decide: true }) }, [`POST ${ONE}/decide`]: { request: serverDetail({ stage: 'plan' }) } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('live-pick-approve'));
    fireEvent.click(screen.getByTestId('live-needs-design'));
    fireEvent.click(screen.getByTestId('live-approve'));
    await waitFor(() => expect(sent[0]?.body).toMatchObject({ approve: true, needsDesign: false }));
  });

  it('sends the recommended answers as they are, or the person’s own words', async () => {
    const asked = serverDetail({ stage: 'interview', yourTurn: true, questions: [serverQuestion('7'), serverQuestion('8', { seq: 2, question: 'How long are they kept?' })] }, { answer: true });
    const sent = server({ [`GET ${ONE}`]: { request: asked }, [`POST ${ONE}/answer`]: { request: serverDetail({ stage: 'interview' }) } });
    at('/delivery/REQ-1001');
    fireEvent.change(await screen.findByLabelText('Your own answer: How long are they kept?'), { target: { value: 'One year' } });
    fireEvent.click(screen.getByTestId('live-send-answers'));
    await waitFor(() => expect(sent[0]?.body).toEqual({ answers: [{ questionId: '7', selected: ['Same database'], other: '' }, { questionId: '8', selected: [], other: 'One year' }], assumeRest: false }));
  });

  it('never sends half the answers without the person choosing to', async () => {
    const asked = serverDetail({ stage: 'clarify', yourTurn: true, questions: [serverQuestion('7', { stage: 'clarify', options: [] })] }, { answer: true });
    const sent = server({ [`GET ${ONE}`]: { request: asked }, [`POST ${ONE}/answer`]: { request: serverDetail() } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('live-send-answers'));
    expect(screen.getByRole('alert')).toHaveTextContent('Still to answer: Where are reminders kept?');
    expect(sent).toEqual([]);
    fireEvent.click(screen.getByTestId('live-assume'));
    await waitFor(() => expect(sent[0]?.body).toEqual({ answers: [], assumeRest: true }));
  });

  it('reads every decision back before the architecture is written', async () => {
    const readback = serverQuestion('9', { kind: 'readback', options: [{ label: 'Write the architecture', description: '', recommended: true }, { label: 'Change something first', description: '', recommended: false }] });
    const decisions = [{ id: 'database', name: 'Database', choice: 'The alumni database', why: 'It is there', by: 'person', person: 'Farah' }, { id: 'children', name: 'Children’s data', choice: 'Not relevant', why: 'Alumni are adults', by: 'default' }];
    const sent = server({
      [`GET ${ONE}`]: { request: serverDetail({ stage: 'interview', yourTurn: true, questions: [readback], design: { decisions, assumptions: ['Kept one year'], openQuestions: [], confirmed: false } }, { answer: true }) },
      [`POST ${ONE}/answer`]: { request: serverDetail({ stage: 'design' }) },
    });
    at('/delivery/REQ-1001');
    expect(await screen.findByTestId('live-readback')).toHaveTextContent('The alumni database');
    expect(screen.getByTestId('decisions-not-needed')).toHaveTextContent('Does not apply here: Children’s dataChildren’s data: Alumni are adults');
    fireEvent.click(screen.getByTestId('live-readback-pick-change'));
    expect(screen.queryByTestId('live-readback-write')).toBeNull();
    fireEvent.change(screen.getByLabelText('What should change?'), { target: { value: 'Use a new table' } });
    fireEvent.click(screen.getByTestId('live-readback-change'));
    await waitFor(() => expect(sent[0]?.body).toEqual({ answers: [{ questionId: '9', selected: ['Change something first'], other: 'Use a new table' }], assumeRest: false }));
  });

  it('moves a story, and shows the server’s own words when it says no', async () => {
    const build = serverDetail({ stage: 'build', stories: [serverStory('S1', 'todo'), serverStory('S2', 'done')], storyCount: { done: 1, total: 2 } }, { moveStories: true });
    const sent = server({ [`GET ${ONE}`]: { request: build }, [`POST ${ONE}/story`]: { fail: 409, code: 'stale', message: 'This request is on hold. Resume it first.' } });
    at('/delivery/REQ-1001');
    fireEvent.change(await screen.findByLabelText('Status of S1'), { target: { value: 'doing' } });
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/story`, body: { ref: 'S1', status: 'doing' } }]));
    await waitFor(() => expect(useStore.getState().toasts.some((t) => t.body === 'This request is on hold. Resume it first.')).toBe(true));
    expect(screen.getByLabelText('Status of S1')).toHaveValue('todo');
  });

  it('shows a mockup with scripts and forms switched off', async () => {
    server({ [`GET ${ONE}`]: { request: serverDetail() }, [`GET ${ONE}/documents/mockup/1`]: { kind: 'mockup', version: 1, format: 'html', body: '<h1>Reminders</h1>' } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('doc-read-mockup'));
    const frame = await screen.findByTestId('mockup-frame');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(frame).toHaveAttribute('srcdoc', '<h1>Reminders</h1>');
  });

  it('says how many standards were not checked', async () => {
    const arch = serverDoc('architecture', 1, { meta: { compliance: { agreed: 62, checked: 38, met: 36, exceptions: 2 } } });
    server({ [`GET ${ONE}`]: { request: serverDetail({ documents: [arch] }) } });
    at('/delivery/REQ-1001');
    expect(await screen.findByTestId('doc-standards')).toHaveTextContent('36 of 38 standards met, 2 exceptions. 24 more were not checked');
  });

  it('needs a reason to cancel, and tells an agent that stopped to try again', async () => {
    const stuck = { by: 'agent', who: 'POA', what: 'Reading the request.', since: '2026-12-23T04:00:00.000Z', working: false, problem: 'Open WebUI answered with an error (HTTP 504).', stopped: true };
    const sent = server({ [`GET ${ONE}`]: { request: serverDetail({ stage: 'analyse', waiting: stuck }, { retry: true, cancel: true }) }, [`POST ${ONE}/retry`]: { request: serverDetail({ stage: 'analyse' }) }, [`POST ${ONE}/cancel`]: { request: serverDetail({ stage: 'cancelled' }) } });
    at('/delivery/REQ-1001');
    expect(await screen.findByTestId('live-problem')).toHaveTextContent('HTTP 504');
    expect(screen.getByRole('heading', { name: 'POA could not finish' })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('live-cancel'));
    expect(await screen.findByTestId('live-ask-go')).toBeDisabled();
    fireEvent.change(screen.getByTestId('live-ask-text'), { target: { value: 'Asked twice' } });
    fireEvent.click(screen.getByTestId('live-ask-go'));
    await waitFor(() => expect(sent[0]).toEqual({ url: `${ONE}/cancel`, body: { reason: 'Asked twice' } }));
  });

  it('says why when it cannot be opened', async () => {
    server({ [`GET ${ONE}`]: { fail: 404, code: 'not_found', message: 'No such request.' } });
    at('/delivery/REQ-1001');
    expect(await screen.findByTestId('live-failed')).toHaveTextContent('No such request.');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('REQ-1001');
  });
});

describe('while the page stays open', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true }));
  afterEach(() => void vi.useRealTimers());
  const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
  const looks = () => vi.mocked(fetch).mock.calls.filter(([url, init]) => url === ONE && init?.method !== 'POST').length;

  it('a newer version has to be opened before it can be approved, and the typed comment stays', async () => {
    let now = serverDetail({ yourTurn: true }, { decide: true });
    server({ [`GET ${ONE}`]: () => ({ request: now }), [`GET ${ONE}/documents/brd/2`]: { kind: 'brd', version: 2, format: 'markdown', body: '# BRD' } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('live-pick-approve'));
    fireEvent.change(screen.getByLabelText(/^Note \(optional\)/), { target: { value: 'Looks right' } });
    expect(screen.getByTestId('live-approve')).toBeEnabled();
    now = serverDetail({ yourTurn: true, documents: [serverDoc('brd', 2), serverDoc('brd', 1, { status: 'changes_requested' })] }, { decide: true });
    await wait(60_000);
    expect(screen.getByTestId('live-which')).toHaveTextContent('Version 2 of the BRD is new');
    // The yes was for version 1, so it has to be chosen again.
    expect(screen.queryByTestId('live-approve')).toBeNull();
    fireEvent.click(screen.getByTestId('live-pick-approve'));
    expect(screen.getByTestId('live-approve')).toBeDisabled();
    expect(screen.getByDisplayValue('Looks right')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Read the BRD' }));
    expect(screen.getByTestId('live-approve')).toBeEnabled();
  });

  it('keeps what was on screen when a look fails, tries again, and stops once the page is left', async () => {
    let down = false;
    server({ [`GET ${ONE}`]: () => (down ? { fail: 400, code: 'odd', message: 'Odd.' } : { request: serverDetail() }) });
    const { unmount } = at('/delivery/REQ-1001');
    await screen.findByTestId('live-request');
    down = true;
    await wait(60_000);
    expect(screen.getByText(/the page keeps trying/)).toBeInTheDocument();
    down = false;
    await wait(60_000);
    expect(screen.queryByText(/the page keeps trying/)).toBeNull();
    unmount();
    const before = looks();
    await wait(300_000);
    expect(looks()).toBe(before);
  });

  it('an answer that comes in after the page was left starts nothing', async () => {
    let arrive: (r: Response) => void = () => undefined;
    server({ [`GET ${ONE}`]: { request: serverDetail({}, { hold: true }) } });
    const { unmount } = at('/delivery/REQ-1001');
    fireEvent.change(await screen.findByTestId('live-comment'), { target: { value: 'Hello' } });
    const calm = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((url, init) => (init?.method === 'POST' ? new Promise((done) => { arrive = done; }) : calm(url, init)));
    fireEvent.click(screen.getByTestId('live-comment-send'));
    unmount();
    const before = looks();
    await act(async () => arrive(json({ success: true, data: { request: serverDetail() } })));
    await wait(300_000);
    expect(looks()).toBe(before);
  });
});

describe('what is said about it', () => {
  it('no empty answer form when the last question was answered elsewhere', async () => {
    server({ [`GET ${ONE}`]: { request: serverDetail({ stage: 'interview', yourTurn: true, questions: [] }, { answer: true }) } });
    at('/delivery/REQ-1001');
    expect(await screen.findByTestId('live-who')).toBeInTheDocument();
    expect(screen.queryByTestId('live-send-answers')).toBeNull();
  });

  it('marks a comment the agents do not read, and what a seat is not shown', async () => {
    setDepth('expert');
    const line = { id: 3, requestId: 'REQ-1001', at: '2026-12-23T04:02:00.000Z', kind: 'comment', by: 'person', name: 'Someone', via: 'jira', text: 'Please hurry', from: null, to: null, data: { heard: false } };
    const run = { id: 1, agent: 'flightdeck-poa', job: 'analyse', status: 'ok', error: null, tries: 1, memory: null, context: null, past: null, ms: 54_000, at: '2026-12-23T04:00:00.000Z' };
    server({ [`GET ${ONE}`]: { request: serverDetail({ activity: [...serverActivity, line], runs: [run] }) } });
    at('/delivery/REQ-1001');
    expect(await screen.findAllByTestId('activity-unheard')).toHaveLength(1);
    expect(within(screen.getByTestId('agent-runs')).getAllByText('Not shown to your seat')).toHaveLength(4);
  });

  it('saves a change only when something changed, and says what it led to', async () => {
    const sent = server({ [`GET ${ONE}`]: { request: serverDetail({}, { change: true }) }, [`POST ${ONE}/source`]: { request: serverDetail({ stage: 'interview' }) }, [`POST ${ONE}/change`]: { request: serverDetail({ stage: 'interview' }) } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('live-change'));
    expect(await screen.findByTestId('live-ask-go')).toBeDisabled();
    fireEvent.change(screen.getByTestId('live-ask-text'), { target: { value: 'Alumni register for an event, and need two reminders.' } });
    fireEvent.click(screen.getByTestId('live-ask-go'));
    await waitFor(() => expect(sent).toHaveLength(1));
    await waitFor(() => expect(useStore.getState().toasts.some((t) => t.body === 'It is on record. The approved work does not change.')).toBe(true));
  });
});

describe('the list', () => {
  it('puts yours first and shows what happened on every request', async () => {
    server({ 'GET /api/delivery/requests': listing({ requests: [serverCard({ id: 'REQ-1002', title: 'Fee report' }), serverCard({ yourTurn: true })], activity: [{ ...serverActivity[0], title: 'Event reminders for alumni' }] }) });
    at('/delivery');
    expect(within(await screen.findByTestId('live-yours')).getByTestId('live-row')).toHaveAttribute('data-id', 'REQ-1001');
    expect(within(screen.getByTestId('live-moving')).getByTestId('live-row')).toHaveAttribute('data-id', 'REQ-1002');
    expect(within(screen.getByTestId('live-moving')).getByTestId('live-row')).toHaveTextContent('step 3 of 12, Approve the BRD');
    expect(within(screen.getByTestId('activity')).getByRole('link')).toHaveAttribute('href', '/delivery/REQ-1001');
  });

  it('is honest when there is nothing, when agents are off and when the server is away', async () => {
    server({ 'GET /api/delivery/requests': listing({ agentsConnected: false }) });
    const { unmount } = at('/delivery');
    expect(await screen.findByText('You haven’t asked for anything yet')).toBeInTheDocument();
    expect(screen.getByTestId('live-no-agents')).toBeInTheDocument();
    unmount();
    server({ 'GET /api/delivery/requests': { fail: 500, code: 'internal', message: 'Something went wrong.' } });
    at('/delivery');
    expect(await screen.findByTestId('live-failed')).toHaveTextContent('Something went wrong.');
  });
});

describe('a new request', () => {
  it('reads files first, then sends their words once with the form’s own key', async () => {
    const sent = server({
      'GET /api/delivery/requests': listing(),
      'POST /api/delivery/read-files': { files: [{ name: 'need.docx', text: 'Send reminders to alumni.', cut: false, masked: 2 }], failed: [{ name: 'scan.pdf', reason: 'No text found in it.' }] },
      'POST /api/delivery/requests': { request: serverDetail() },
      [`GET ${ONE}`]: { request: serverDetail() },
    });
    at('/delivery/new');
    fireEvent.click(await screen.findByTestId('live-send'));
    expect(screen.getByRole('alert')).toHaveTextContent('Give the request a short name.');
    fireEvent.change(screen.getByTestId('live-title'), { target: { value: 'Event reminders' } });
    fireEvent.change(screen.getByTestId('live-file-input'), { target: { files: [new File(['x'], 'need.docx'), new File(['y'], 'scan.pdf')] } });
    expect(await screen.findByText(/2 personal details hidden/)).toBeInTheDocument();
    expect(screen.getByText('scan.pdf: No text found in it.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('live-send'));
    await screen.findByTestId('live-request');
    const raised = sent.filter((s) => s.url === '/api/delivery/requests');
    expect(raised).toHaveLength(1);
    expect(raised[0]?.body).toMatchObject({ title: 'Event reminders', text: '', files: [{ name: 'need.docx', text: 'Send reminders to alumni.' }], key: expect.stringMatching(/^[A-Za-z0-9-]{8,80}$/) });
  });

  it('waits for the files, keeps a removed one away, and gives changed words a key of their own', async () => {
    let arrive: ((r: Response) => void) | null = null;
    const sent = server({ 'GET /api/delivery/requests': listing(), 'POST /api/delivery/requests': { fail: 503, code: 'busy', message: 'Try again.' }, 'POST /api/delivery/read-files': { files: [{ name: 'a.txt', text: 'First', cut: false, masked: 0 }], failed: [] } });
    at('/delivery/new');
    fireEvent.change(await screen.findByTestId('live-title'), { target: { value: 'Event reminders' } });
    fireEvent.change(screen.getByTestId('live-file-input'), { target: { files: [new File(['x'], 'a.txt')] } });
    await screen.findByText('a.txt');
    const calm = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((url, init) => (String(url).endsWith('/read-files') ? new Promise((done) => { arrive = done; }) : calm(url, init)));
    fireEvent.change(screen.getByTestId('live-file-input'), { target: { files: [new File(['y'], 'b.txt')] } });
    expect(screen.getByTestId('live-send')).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Remove a.txt'));
    await waitFor(() => expect(arrive).not.toBeNull());
    await act(async () => arrive?.(json({ success: true, data: { files: [{ name: 'b.txt', text: 'Second', cut: false, masked: 0 }], failed: [] } })));
    expect(await screen.findByText('b.txt')).toBeInTheDocument();
    expect(screen.queryByText('a.txt')).toBeNull();

    const keys = () => sent.filter((s) => s.url === '/api/delivery/requests').map((s) => (s.body as { key: string }).key);
    const press = async (n: number) => {
      await waitFor(() => expect(screen.getByTestId('live-send')).toBeEnabled());
      fireEvent.click(screen.getByTestId('live-send'));
      await waitFor(() => expect(keys()).toHaveLength(n));
    };
    await press(1);
    await press(2);
    await waitFor(() => expect(screen.getByTestId('live-title')).toBeEnabled());
    fireEvent.change(screen.getByTestId('live-title'), { target: { value: 'Event reminders for alumni' } });
    await press(3);
    expect(keys()[1]).toBe(keys()[0]);
    expect(keys()[2]).not.toBe(keys()[0]);
  });

  it('tells a seat that cannot raise one', async () => {
    server({ 'GET /api/delivery/requests': listing({ can: { raise: false, seeAll: true } }) });
    at('/delivery/new');
    expect(await screen.findByText('Your seat follows requests but does not raise them.')).toBeInTheDocument();
    expect(screen.getByTestId('live-send')).toBeDisabled();
  });
});

describe('the Jira link', () => {
  const link = { connected: true, missing: [], problem: null, seats: [{ id: 3, name: 'Rohan', role: 'product_owner' }], projectKey: 'FDT', projectUrl: 'https://jira.example/browse/FDT', webhook: false, everySeconds: 60, people: [{ accountId: 'acc-1', name: 'R. Kumar', userId: null }], state: { lastOkAt: new Date().toISOString(), lastError: null, lastErrorAt: null } };

  it('links a person’s Jira account to a seat, and syncs when asked', async () => {
    const sent = server({ 'GET /api/delivery/jira': link, 'POST /api/delivery/jira/people': { accountId: 'acc-1', userId: 3 }, 'POST /api/delivery/jira/sync': { ran: true, read: 2, wrote: 1, problems: [] } });
    at('/jira-link');
    expect(await screen.findByTestId('jira-pill')).toHaveTextContent('In step');
    fireEvent.change(screen.getByLabelText('Seat of R. Kumar'), { target: { value: '3' } });
    await waitFor(() => expect(screen.getByLabelText('Seat of R. Kumar')).toHaveValue('3'));
    expect(sent[0]).toEqual({ url: '/api/delivery/jira/people', body: { accountId: 'acc-1', userId: 3 } });
    fireEvent.click(screen.getByTestId('jira-sync'));
    await waitFor(() => expect(sent[1]?.url).toBe('/api/delivery/jira/sync'));
  });

  it('names what is missing when Jira is not connected', async () => {
    server({ 'GET /api/delivery/jira': { connected: false, missing: ['JIRA_API_TOKEN'], seats: [], people: [], state: null } });
    at('/jira-link');
    expect(await screen.findByTestId('jira-missing')).toHaveTextContent('JIRA_API_TOKEN');
  });
});
