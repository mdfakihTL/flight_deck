import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { serverBuild, serverDetail, serverLoad, serverQuestion, serverRelease, serverSmoke } from './deliveryFixtures';
import { at, ONE, server, setDepth, setSeat, toastSays, type Reply } from './deliveryTestKit';

const SINCE = '2026-12-23T04:00:00.000Z';

afterEach(() => {
  vi.unstubAllGlobals();
  setDepth('simple');
  setSeat('requester');
});

describe('the release gate', () => {
  it('shows how to accept it, and accepts the plan that is on screen', async () => {
    const sent = server({ [`GET ${ONE}`]: { request: serverRelease({ yourTurn: true }, { release: true }) }, [`POST ${ONE}/release`]: { request: serverDetail({ stage: 'done' }) }, [`GET ${ONE}/documents/test_plan/1`]: { kind: 'test_plan', version: 1, format: 'markdown', body: '# Test plan' } });
    at('/delivery/REQ-1001');
    expect(await screen.findByRole('heading', { name: 'Is the result right?' })).toBeInTheDocument();
    expect(screen.getByTestId('release-how')).toHaveTextContent('Register, then look at your inbox.');
    expect(screen.getByTestId('release-smoke')).toHaveTextContent('No smoke test was run from FlightDeck since this came to QA.');
    fireEvent.click(screen.getByTestId('release-read-test-plan'));
    expect(await screen.findByTestId('doc-body')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('release-pick-accept'));
    fireEvent.click(screen.getByTestId('release-accept'));
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/release`, body: { version: 2, approve: true, note: '', reopen: [], since: SINCE } }]));
    await waitFor(() => expect(screen.queryByTestId('release-decide')).toBeNull());
  });

  it('sends chosen stories back, once it knows which and why', async () => {
    const sent = server({ [`GET ${ONE}`]: { request: serverRelease({ yourTurn: true }, { release: true }) }, [`POST ${ONE}/release`]: { request: serverBuild() } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('release-back'));
    fireEvent.click(screen.getByTestId('release-send-back'));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose at least one story');
    fireEvent.click(screen.getByTestId('release-story-S2'));
    fireEvent.click(screen.getByTestId('release-send-back'));
    expect(screen.getByRole('alert')).toHaveTextContent('Say what is not right');
    expect(sent).toEqual([]);
    fireEvent.change(screen.getByTestId('release-note'), { target: { value: 'No mail arrives.' } });
    fireEvent.click(screen.getByTestId('release-send-back'));
    await waitFor(() => expect(sent[0]?.body).toEqual({ version: 2, approve: false, note: 'No mail arrives.', reopen: ['S2'], since: SINCE }));
  });

  it('cannot be accepted while the last smoke test failed', async () => {
    server({ [`GET ${ONE}`]: { request: serverRelease({ checkTargets: ['https://test.example'], checks: [serverSmoke(false)] }, { release: true }) } });
    at('/delivery/REQ-1001');
    expect(await screen.findByTestId('release-smoke')).toHaveTextContent('The last smoke test of https://test.example failed.');
    expect(screen.getByRole('radio', { name: /Accept the result/ })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /Something is not right/ })).toBeEnabled();
  });

  it('shows the server’s words and looks again when the result changed meanwhile', async () => {
    let looks = 0;
    server({
      [`GET ${ONE}`]: () => { looks += 1; return { request: serverRelease({}, { release: true }) }; },
      [`POST ${ONE}/release`]: { fail: 409, code: 'stale', message: 'Something changed since you wrote this. Look again, then decide.' },
    });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('release-pick-accept'));
    fireEvent.click(screen.getByTestId('release-accept'));
    await waitFor(() => expect(toastSays('Something changed since you wrote this. Look again, then decide.')).toBe(true));
    await waitFor(() => expect(looks).toBe(2));
  });

  it('tells everybody else who can do it', async () => {
    server({ [`GET ${ONE}`]: { request: serverRelease() } });
    at('/delivery/REQ-1001');
    expect(await screen.findByTestId('live-who')).toHaveTextContent('QA, not the person who asked');
    expect(screen.queryByTestId('release-decide')).toBeNull();
  });
});

describe('the plans', () => {
  it('say what is in them, and never that they wait for an approval', async () => {
    server({ [`GET ${ONE}`]: { request: serverRelease() } });
    at('/delivery/REQ-1001');
    const docs = await screen.findAllByTestId('live-doc');
    expect(docs.map((d) => d.getAttribute('data-kind'))).toEqual(['test_plan', 'release_plan']);
    expect(docs[0]).toHaveTextContent('8 hidden tests, 2 smoke checks, a load test with 10 users for 20 seconds and 1 step to accept it.');
    expect(docs[1]).toHaveTextContent('5 steps, with 1 change in AWS. People carry it out.');
    expect(screen.getByTestId('live-documents')).not.toHaveTextContent('Waits for approval');
  });
});

describe('smoke and load tests', () => {
  const sites = ['https://test.example', 'https://uat.example'];

  it('runs one against the chosen site, says how long it takes, and leaves the rest of the page usable', async () => {
    setSeat('qa');
    let arrive: (r: Reply) => void = () => undefined;
    const sent = server({ [`GET ${ONE}`]: { request: serverRelease({ checkTargets: sites }, { runChecks: true }) }, [`POST ${ONE}/check`]: () => new Promise<Reply>((done) => { arrive = done; }) });
    at('/delivery/REQ-1001');
    expect(await screen.findByTestId('check-status')).toHaveTextContent('The load test sends 10 users for 20 seconds.');
    fireEvent.change(screen.getByTestId('check-target'), { target: { value: sites[1] } });
    fireEvent.click(screen.getByTestId('check-smoke'));
    await waitFor(() => expect(screen.getByTestId('check-status')).toHaveTextContent('The smoke test is running. It takes up to half a minute.'));
    expect(screen.getByTestId('check-smoke')).toBeDisabled();
    expect(screen.getByTestId('check-load')).toBeDisabled();
    expect(screen.getByTestId('live-comment')).toBeEnabled();
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/check`, body: { kind: 'smoke', target: sites[1] } }]));
    await act(async () => arrive({ request: serverRelease({ checkTargets: sites, checks: [serverSmoke(false)] }, { runChecks: true }) }));
    const row = await screen.findByTestId('live-check');
    expect(row).toHaveTextContent('Failed');
    expect(within(row).getByTestId('smoke-steps')).toHaveTextContent('It answered 502 instead of 200.');
    expect(toastSays('Smoke test failed')).toBe(true);
    expect(screen.getByTestId('check-smoke')).toBeEnabled();
  });

  it('says why one did not run', async () => {
    setSeat('qa');
    server({ [`GET ${ONE}`]: { request: serverRelease({ checkTargets: sites }, { runChecks: true }) }, [`POST ${ONE}/check`]: { fail: 409, code: 'stale', message: 'Another test is running. Try again in half a minute.' } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('check-load'));
    await waitFor(() => expect(toastSays('Another test is running. Try again in half a minute.')).toBe(true));
    expect(screen.getByTestId('check-load')).toBeEnabled();
  });

  it('shows the newest of each kind with its numbers, and folds the earlier ones', async () => {
    server({ [`GET ${ONE}`]: { request: serverRelease({ checks: [serverLoad(false), serverSmoke(true), serverSmoke(false, { at: '2026-12-22T04:00:00.000Z' })] }) } });
    at('/delivery/REQ-1001');
    const history = within(await screen.findByTestId('checks-history'));
    expect(history.getAllByTestId('live-check').map((c) => `${c.getAttribute('data-kind')} ${c.getAttribute('data-passed')}`)).toEqual(['load false', 'smoke true', 'smoke false']);
    expect(history.getByText('Earlier runs (1)')).toBeInTheDocument();
    expect(history.getByTestId('load-numbers')).toHaveTextContent('1.2% (5 of 420)');
    expect(history.getByText(/more than 800 ms/)).toBeInTheDocument();
    expect(screen.queryByTestId('checks-run')).toBeNull();
  });

  it('says so when no test site is set up, but only to a seat that could run one', async () => {
    setSeat('developer');
    server({ [`GET ${ONE}`]: { request: serverRelease() } });
    const { unmount } = at('/delivery/REQ-1001');
    expect(await screen.findByTestId('checks-no-site')).toHaveTextContent('No test site is set up on the server (CHECK_TARGETS)');
    unmount();
    setSeat('requester');
    at('/delivery/REQ-1001');
    await screen.findByTestId('live-documents');
    expect(screen.queryByTestId('live-checks')).toBeNull();
  });
});

describe('asked before', () => {
  it('a request that repeats another one points to it', async () => {
    server({ [`GET ${ONE}`]: { request: serverDetail({ stage: 'cancelled', duplicateOf: 'REQ-1000' }) } });
    at('/delivery/REQ-1001');
    expect(within(await screen.findByTestId('live-duplicate')).getByRole('link', { name: 'REQ-1000' })).toHaveAttribute('href', '/delivery/REQ-1000');
  });

  it('gives no link to a request this person may not open', async () => {
    server({ [`GET ${ONE}`]: { request: serverDetail({ stage: 'cancelled', duplicateOf: 'REQ-1000', duplicateMayOpen: false }) } });
    at('/delivery/REQ-1001');
    const line = await screen.findByTestId('live-duplicate');
    expect(line).toHaveTextContent(/REQ-1000.*product owner can tell you/);
    expect(within(line).queryByRole('link')).toBeNull();
  });

  it('the question reads well, offers the other request to compare, and takes words next to the pick', async () => {
    setSeat('product_owner');
    const same = serverQuestion('5', {
      mustPick: true, stage: 'clarify', question: 'This looks like REQ-1000 “Alumni mails”, which is at “Build”. Is it the same?',
      options: [{ label: 'Yes, the same: stop this one and follow REQ-1000', description: '', recommended: false }, { label: 'No, it is different: go on', description: '', recommended: false }],
    });
    const sent = server({ [`GET ${ONE}`]: { request: serverDetail({ stage: 'clarify', yourTurn: true, questions: [same] }, { answer: true }) }, [`POST ${ONE}/answer`]: { fail: 400, code: 'bad_request', message: 'Pick one of the options for: Is it the same?' } });
    at('/delivery/REQ-1001');
    expect(await screen.findByRole('heading', { name: 'POA has a question for you' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open REQ-1000 to compare' })).toHaveAttribute('href', '/delivery/REQ-1000');
    fireEvent.click(screen.getByTestId('live-send-answers'));
    expect(screen.getByRole('alert')).toHaveTextContent('Still to answer');
    fireEvent.click(screen.getByRole('radio', { name: 'No, it is different: go on' }));
    fireEvent.change(screen.getByLabelText(/Your own answer/), { target: { value: 'This one is SMS.' } });
    fireEvent.click(screen.getByTestId('live-send-answers'));
    await waitFor(() => expect(sent[0]?.body).toEqual({ answers: [{ questionId: '5', selected: ['No, it is different: go on'], other: 'This one is SMS.' }], assumeRest: false }));
    await waitFor(() => expect(toastSays(/Pick one of the options/)).toBe(true));
  });
});
