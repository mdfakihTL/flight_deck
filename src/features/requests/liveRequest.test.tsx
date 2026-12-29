import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreDemoData, setDemoDataForImports } from '../../test/demoData';
import { serverDoc, serverFloor, serverMessage, serverRequest } from '../../test/floorFixtures';

interface Sent {
  path: string;
  body: unknown;
}
const ONE = '/api/floor/requests/REQ-1001';

/** The page of one request on the real floor, in one seat, over a stand-in for the server. */
async function open(request: Record<string, unknown>, seat: string, docs: Record<string, { format: string; body: string }> = {}): Promise<Sent[]> {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (method === 'POST') sent.push({ path: url.replace(ONE, ''), body: init?.body ? JSON.parse(init.body as string) : undefined });
    const doc = Object.keys(docs).find((id) => url === `${ONE}/documents/${id}`);
    const data = doc ? { id: doc, ...docs[doc] } : url === '/api/floor' ? serverFloor({ requests: [request] }) : { request, names: {} };
    return new Response(JSON.stringify({ success: true, data }), { headers: { 'Content-Type': 'application/json' } });
  });
  setDemoDataForImports(false);
  const { useStore } = await import('../../store/useStore');
  const { RequestDetailPage } = await import('./RequestDetailPage');
  const { NewRequestPage } = await import('./NewRequestPage');
  useStore.getState().actions.lockSeat(seat);
  useStore.getState().actions.setDepth('expert');
  render(
    <MemoryRouter initialEntries={[seat === 'asha' && request.stepId === 'intake' ? '/requests/new' : '/requests/REQ-1001']}>
      <Routes>
        <Route path="/requests/new" element={<NewRequestPage />} />
        <Route path="/requests/:id" element={<RequestDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
  return sent;
}
const button = (name: string | RegExp) => screen.findByRole('button', { name });

describe('one request on the real floor', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    restoreDemoData();
  });

  it('a decision takes two steps, and a no needs its reason', async () => {
    const sent = await open(serverRequest(), 'rohan');
    fireEvent.click(await screen.findByRole('radio', { name: 'Close with a reason' }));
    expect(await button('Confirm: Close with a reason')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Why is it closed?'), { target: { value: 'We bought a tool for this' } });
    expect(sent).toEqual([]);
    fireEvent.click(await button('Confirm: Close with a reason'));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ path: '/gate', body: { gate: 'H1', choice: 'Close with a reason', note: 'We bought a tool for this' } });
  });

  it('shows serious security findings at the review, and merges over them only with a reason', async () => {
    const serious = [{ severity: 'critical', file: 'src/lib/auth.ts', problem: 'Anybody can sign in with a made-up token.' }];
    const sent = await open(serverRequest({ stepId: 'h4', status: 'in_review', builderId: 'kabir', buildWay: 'B', touchedBy: ['asha', 'kabir'] }, { serious }), 'farah');
    const warning = await screen.findByRole('region', { name: 'Serious findings' });
    expect(warning).toHaveTextContent('1 serious finding is not fixed');
    expect(warning).toHaveTextContent('Critical: Anybody can sign in with a made-up token.');
    fireEvent.click(screen.getByRole('radio', { name: 'Approve and merge' }));
    fireEvent.change(screen.getByLabelText('Why can it be merged as it is?'), { target: { value: 'Good' } });
    expect(await button('Confirm: Approve and merge')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Why can it be merged as it is?'), { target: { value: 'A trial with made-up data' } });
    fireEvent.click(await button('Confirm: Approve and merge'));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ path: '/gate', body: { gate: 'H4', choice: 'Approve and merge', note: 'A trial with made-up data' } });
  });

  it('shows at the review that the change does not build, and merges it only with a reason', async () => {
    const build = { state: 'failed', checks: [{ name: 'Vercel', state: 'failed', url: 'https://vercel.com/tle/desk-flow/1' }, { name: 'tests', state: 'passed' }, { name: 'odd', state: 'failed', url: 'javascript:alert(1)' }] };
    await open(serverRequest({ stepId: 'h4', status: 'in_review', builderId: 'kabir', buildWay: 'B', touchedBy: ['asha', 'kabir'] }, { build }), 'farah');
    const box = await screen.findByRole('region', { name: 'Build result' });
    expect(box).toHaveTextContent('This change does not build');
    expect(within(box).getByRole('link', { name: /Vercel/ })).toHaveAttribute('href', 'https://vercel.com/tle/desk-flow/1');
    expect(within(box).getAllByRole('link')).toHaveLength(1);
    fireEvent.click(screen.getByRole('radio', { name: 'Approve and merge' }));
    expect(await button('Confirm: Approve and merge')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Why can it be merged as it is?'), { target: { value: 'A trial with made-up data' } });
    expect(await button('Confirm: Approve and merge')).toBeEnabled();
  });

  it('says that the change goes wrong when only FlightDeck’s own run of it failed', async () => {
    const at = (checks: object[]) => serverRequest({ stepId: 'h4', status: 'in_review', builderId: 'kabir', buildWay: 'B', touchedBy: ['asha', 'kabir'] }, { build: { state: 'failed', checks } });
    await open(at([{ name: 'Vercel', state: 'passed' }, { name: 'FlightDeck run', state: 'failed', url: 'https://github.com/tle/desk-flow/actions/runs/1' }]), 'farah');
    const box = await screen.findByRole('region', { name: 'Build result' });
    expect(box).toHaveTextContent('This change goes wrong when it is run');
    expect(box).not.toHaveTextContent('does not build');
    expect(box).toHaveTextContent('Open the log of FlightDeck run');
    fireEvent.click(screen.getByRole('radio', { name: 'Approve and merge' }));
    expect(await button('Confirm: Approve and merge')).toBeDisabled();
  });

  it.each([['running', 'The build is still running', true], ['passed', 'This change builds', false], ['unknown', 'Nobody can say here whether this change builds', false]])('a build that is %s: “%s”', async (state, words, needsReason) => {
    await open(serverRequest({ stepId: 'h4', status: 'in_review', builderId: 'kabir', buildWay: 'B', touchedBy: ['asha', 'kabir'] }, { build: { state, checks: state === 'unknown' ? [] : [{ name: 'Vercel', state }], ...(needsReason ? {} : { unread: true }) } }), 'farah');
    const box = await screen.findByRole('region', { name: 'Build result' });
    expect(box).toHaveTextContent(words);
    expect(/may not read the results of GitHub Actions/.test(box.textContent ?? '')).toBe(!needsReason);
    fireEvent.click(screen.getByRole('radio', { name: 'Approve and merge' }));
    expect(screen.queryByLabelText('Why can it be merged as it is?') !== null).toBe(needsReason);
  });

  it('reads a server that does not send findings yet, and then asks for no reason', async () => {
    const request = serverRequest({ stepId: 'h4', status: 'in_review', builderId: 'kabir', buildWay: 'B', touchedBy: ['asha', 'kabir'] });
    const { serious: _, ...older } = request.live as Record<string, unknown>;
    await open({ ...request, live: older }, 'farah');
    fireEvent.click(await screen.findByRole('radio', { name: 'Approve and merge' }));
    expect(await button('Confirm: Approve and merge')).toBeEnabled();
    expect(screen.queryByRole('region', { name: 'Serious findings' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'New packages' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Build result' })).toBeNull();
  });

  it('shows the packages an approval adds, and which one it does not', async () => {
    const packages = [
      { name: 'next', version: '16.5.3', why: 'The pages', runsAtInstall: true },
      { name: 'made-up-thing', version: null, why: 'Used in src/a.ts', warning: 'npm does not know “made-up-thing”, so it was not added.' },
    ];
    await open(serverRequest({ stepId: 'h4', status: 'in_review', builderId: 'kabir', buildWay: 'B', touchedBy: ['asha', 'kabir'] }, { serious: [], packages }), 'farah');
    const box = await screen.findByRole('region', { name: 'New packages' });
    expect(box).toHaveTextContent('Approving adds 1 new package');
    expect(box).toHaveTextContent('next 16.5.3');
    expect(box).toHaveTextContent('Runs a command of its own when it is installed.');
    expect(box).toHaveTextContent('made-up-thing not added');
    expect(within(box).getByRole('link', { name: /next/ })).toHaveAttribute('href', 'https://www.npmjs.com/package/next');
  });

  it('keeps the needs of one message together when the person asks for it', async () => {
    const candidates = ['a', 'b'].map((id) => ({ id, text: `Need ${id}`, tag: 'new', evidence: 'Nothing like it', picked: true }));
    const sent = await open(serverRequest({ stepId: 'h0', candidates }, { canKeepTogether: true }), 'asha');
    fireEvent.click(await screen.findByRole('radio', { name: /Keep together as one request/ }));
    expect(screen.queryByText(/Each one gets its own case file/)).toBeNull();
    fireEvent.click(await button('Submit as one request'));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ path: '/pick', body: { ids: ['a', 'b'], together: true } });
  });

  it('opens a document the server sends, as text and never as a script', async () => {
    await open(serverRequest({ artifacts: [serverDoc(7, 'tdrf_item', { title: 'Request write-up' })] }), 'rohan', { a7: { format: 'markdown', body: '# Why\n\nAlumni **forget** events. <script>window.hit = 1</script>' } });
    fireEvent.click((await screen.findAllByRole('button', { name: /Request write-up/ }))[0]);
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('forget')).toBeInTheDocument();
    expect(dialog.querySelector('script')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Word' })).toBeInTheDocument();
  });

  it('shows a mockup in a closed frame', async () => {
    await open(serverRequest({ stepId: 'h2', artifacts: [serverDoc(8, 'mockup', { title: 'Mockup', format: 'html', by: 'uxui' })] }), 'rohan', { a8: { format: 'html', body: '<p>Remind me</p>' } });
    fireEvent.click((await screen.findAllByRole('button', { name: /Mockup/ }))[0]);
    const frame = await waitFor(() => {
      const f = document.querySelector('iframe');
      if (!f) throw new Error('no frame yet');
      return f;
    });
    expect(frame.getAttribute('sandbox')).toBe('');
  });

  it('Way A: the developer says when the work is on the branch', async () => {
    const sent = await open(serverRequest({ stepId: 'build', stepState: 'working', buildWay: 'A', builderId: 'kabir', branch: 'feature/req-1001-reminders' }, { byHand: true }), 'kabir');
    fireEvent.click(await button('My work is on the branch'));
    await waitFor(() => expect(sent.map((s) => s.path)).toEqual(['/pushed']));
  });

  it('says that the Coding agent is reading, before there is a plan to confirm', async () => {
    await open(serverRequest({ stepId: 'h3', stepState: 'readback', builderId: 'kabir', branch: 'feature/req-1001-reminders' }), 'kabir');
    expect(await screen.findByText('The Coding agent is reading the spec pack')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '/confirm' })).toBeNull();
  });

  it('an agent that gave up is started again by a person', async () => {
    const sent = await open(serverRequest({ stepId: 'spec', stepState: 'hold', holdReason: 'Stopped after 3 tries: the model did not answer.' }, { canRetry: true }), 'farah');
    expect(await screen.findByText(/Stopped after 3 tries/)).toBeInTheDocument();
    fireEvent.click(await button('Resume'));
    await waitFor(() => expect(sent[0]).toMatchObject({ path: '/hold', body: { on: false } }));
  });

  it('one that waits for another request says so, and that nobody has to press anything', async () => {
    const holdReason = 'Waits for REQ-1000, which is being built in the same project, “budget-approval”. When that is merged, this one starts from its code.';
    await open(serverRequest({ stepId: 'branch', stepState: 'hold', holdReason }), 'farah');
    expect(await screen.findByText(holdReason)).toBeInTheDocument();
    expect(screen.getByText('Waits its turn')).toBeInTheDocument();
    expect(screen.getByText('It goes on by itself. Nobody has to press anything here.')).toBeInTheDocument();
    expect(screen.queryByText(/Budget holds clear|the moment the approval is given/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
  });

  it('takes a decision back only after asking once more', async () => {
    const sent = await open(serverRequest({ stepId: 'spec', stepState: 'working' }, { takeBack: { gate: 'H1', stage: 'h1' } }), 'rohan');
    fireEvent.click(await button('Take back the decision at H1'));
    expect(sent).toEqual([]);
    fireEvent.click(await button('Take it back'));
    await waitFor(() => expect(sent[0]).toMatchObject({ path: '/back', body: { stage: 'h1' } }));
  });

  it('stops with a reason, and opens again', async () => {
    const sent = await open(serverRequest(), 'rohan');
    fireEvent.click(await button('Stop this request'));
    expect(await button('Stop it')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Why does it stop?'), { target: { value: 'The event is off' } });
    fireEvent.click(await button('Stop it'));
    await waitFor(() => expect(sent[0]).toEqual({ path: '/stop', body: { reason: 'The event is off' } }));
    cleanup();
    const again = await open(serverRequest({ status: 'not_taken', stepState: 'done', outcome: 'Stopped' }, { canStop: false, canReopen: true }), 'rohan');
    fireEvent.click(await button('Open it again'));
    await waitFor(() => expect(again.map((s) => s.path)).toEqual(['/reopen']));
  });

  it('answers an agent with the time its question was asked', async () => {
    const question = { fromAgentId: 'specs', toRole: 'product_owner', text: 'Email or WhatsApp?', why: 'It changes the cost.', options: ['Email', 'WhatsApp'], askedAt: 77 };
    const sent = await open(serverRequest({ stepId: 'spec', stepState: 'question', question }), 'rohan');
    expect(await screen.findByText('It changes the cost.')).toBeInTheDocument();
    // One click on an option is a choice, not an answer.
    fireEvent.click(await screen.findByRole('radio', { name: 'Email' }));
    expect(sent).toEqual([]);
    fireEvent.click(await button('Send: Email'));
    await waitFor(() => expect(sent[0]).toEqual({ path: '/answer', body: { text: 'Email', askedAt: 77 } }));
  });

  it('answers in own words when no option fits, and an option can carry a word', async () => {
    const question = { fromAgentId: 'specs', toRole: 'product_owner', text: 'Email or WhatsApp?', options: ['Email', 'WhatsApp'], askedAt: 77 };
    const sent = await open(serverRequest({ stepId: 'spec', stepState: 'question', question }), 'rohan');
    fireEvent.click(await screen.findByRole('radio', { name: 'In my own words' }));
    expect(screen.queryByRole('button', { name: /^Send/ })).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'Your answer in your own words' }), { target: { value: 'both, please' } });
    expect(await button('Send my answer')).toBeEnabled();
    fireEvent.click(screen.getByRole('radio', { name: 'WhatsApp' }));
    fireEvent.click(await button('Send: WhatsApp'));
    await waitFor(() => expect(sent[0]).toEqual({ path: '/answer', body: { text: 'WhatsApp. both, please', askedAt: 77 } }));
  });

  it('a question Flight Control acts on takes only one of its options', async () => {
    const question = { fromAgentId: 'orchestrator', toRole: 'product_owner', text: 'Is it live?', options: ['It is live', 'It went wrong'], fixed: true, askedAt: 77 };
    await open(serverRequest({ stepId: 'release', stepState: 'question', question }), 'rohan');
    const answers = await screen.findByRole('radiogroup', { name: 'Your answer' });
    expect(within(answers).getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['It is live', 'It went wrong']);
    expect(screen.queryByRole('textbox', { name: 'Your answer in your own words' })).toBeNull();
  });

  it('a message Intake cannot read yet is safe, and says why it waits', async () => {
    await open(serverRequest({ stepId: 'intake', stepState: 'hold', holdReason: 'The agents are not connected.', artifacts: [], messages: [serverMessage(1)] }), 'asha');
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'Please remind alumni of the events they signed up for' } });
    fireEvent.click(await button(/Send/));
    expect(await screen.findByText('Your message is safe, but Intake is stuck', undefined, { timeout: 6_000 })).toBeInTheDocument();
    expect(screen.getByText('The agents are not connected.')).toBeInTheDocument();
    expect(screen.queryByText(/item submitted/)).toBeNull();
  });
});
