import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Crew } from '../../integrations/crewApi';
import { averageLine, connectedPill, jobsLine, readLine, runningLine } from '../../domain/orchestrator';
import { serverAlike, serverCrew } from './crewFixtures';
import { serverDetail } from './deliveryFixtures';
import { at, server, setDepth, setSeat } from './deliveryTestKit';

const CREW = '/api/delivery/crew';
const listing = (over: Record<string, unknown> = {}) => ({ requests: [], activity: [], agentsConnected: true, jiraConnected: true, can: { raise: true, seeAll: true }, ...over });

afterEach(() => {
  vi.unstubAllGlobals();
  setDepth('simple');
  setSeat('requester');
});

describe('the words of the orchestrator', () => {
  it('counts jobs, and says what is not known', () => {
    expect([jobsLine({ ok: 0, failed: 0, notUsed: 0 }), jobsLine({ ok: 2, failed: 1, notUsed: 3 })]).toEqual(['No jobs', '2 done, 1 failed, 3 not used']);
    expect([connectedPill(true).word, connectedPill(false).word, connectedPill(null).word]).toEqual(['Connected', 'Not connected', 'Could not check']);
    expect([averageLine(null), averageLine(54_000)]).toEqual(['Not known yet', '54 s']);
    expect(readLine({ jobs: 0, memory: 0, context: 0, past: 0 })).toBe('No jobs this week.');
    const o = (running: number, waiting: number): Crew['orchestrator'] => ({ name: '', what: '', running, waiting, places: 3, limits: { jobsToday: 0, jobsADay: 0, perRequest: 0, perPerson: 0, tries: 0, sendsBack: 0 } });
    expect([runningLine(o(0, 0)), runningLine(o(2, 1)), runningLine(o(1, 0))]).toEqual([expect.stringMatching(/No agent job is running/), '2 of 3 places in use, 1 waits for a place.', '1 of 3 places in use.']);
  });
});

describe('the orchestrator', () => {
  it('shows Flight Control, what needs somebody, and every agent with what it is at', async () => {
    server({ [`GET ${CREW}`]: serverCrew() });
    at('/delivery/crew');
    expect(await screen.findByTestId('crew-running')).toHaveTextContent('1 of 3 places in use, 2 wait for a place.');
    expect(screen.getByTestId('crew-control')).toHaveTextContent('14 of 400');
    const watch = screen.getAllByTestId('crew-watch-item');
    expect(watch[0]).toHaveTextContent('Stuck');
    expect(within(watch[0] as HTMLElement).getByRole('link')).toHaveAttribute('href', '/delivery/REQ-1001');
    expect(within(watch[1] as HTMLElement).queryByRole('link')).toBeNull();
    const agents = within(screen.getByTestId('crew-delivery')).getAllByTestId('crew-agent');
    expect(agents.map((a) => a.getAttribute('data-id'))).toEqual(['flightdeck-poa', 'flightdeck-coder', 'flightdeck-tester']);
    expect(agents[0]).toHaveTextContent('Of 20 jobs: project memory in 18, business context in 9, earlier requests in 4.');
    expect(within(agents[1] as HTMLElement).getByRole('link', { name: 'Fee receipts' })).toHaveAttribute('href', '/delivery/REQ-1002');
    expect(agents[1]).toHaveTextContent('Open WebUI did not answer.');
    expect(agents[2]).toHaveTextContent('Could not check');
    expect(screen.getByTestId('crew-memory')).toHaveTextContent('What the agents read');
  });

  it('keeps the Radar’s agents folded in Simple view, and shows the limits in Expert view', async () => {
    server({ [`GET ${CREW}`]: serverCrew() });
    const { unmount } = at('/delivery/crew');
    await screen.findByTestId('crew-delivery');
    expect(screen.queryByTestId('crew-radar')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /The Radar’s agents/ }));
    expect(screen.getByTestId('crew-radar')).toHaveTextContent('Not connected');
    unmount();
    setDepth('expert');
    at('/delivery/crew');
    expect(await screen.findByTestId('crew-limits')).toHaveTextContent('At most 80 jobs a day for one request and 200 for one person.');
    expect(screen.getByTestId('crew-radar')).toBeInTheDocument();
  });

  it('is calm when nothing needs anybody', async () => {
    server({ [`GET ${CREW}`]: serverCrew({ watch: [] }) });
    at('/delivery/crew');
    expect(await screen.findByTestId('crew-calm')).toHaveTextContent('Nothing needs you.');
  });

  it('says why when it cannot be read', async () => {
    server({ [`GET ${CREW}`]: { fail: 403, code: 'forbidden', message: 'Your seat sees its own requests only.' } });
    at('/delivery/crew');
    expect(await screen.findByTestId('crew-failed')).toHaveTextContent('Your seat sees its own requests only.');
  });

  it('is linked from the live requests, for seats that see them all', async () => {
    setSeat('qa');
    server({ 'GET /api/delivery/requests': listing() });
    const { unmount } = at('/delivery');
    expect(await screen.findByTestId('live-orchestrator')).toHaveAttribute('href', '/delivery/crew');
    unmount();
    server({ 'GET /api/delivery/requests': listing({ can: { raise: true, seeAll: false } }) });
    at('/delivery');
    await screen.findByText('You haven’t asked for anything yet');
    expect(screen.queryByTestId('live-orchestrator')).toBeNull();
  });
});

describe('with the clock', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true }));
  afterEach(() => void vi.useRealTimers());
  const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

  it('looks again about every ten seconds', async () => {
    server({ [`GET ${CREW}`]: serverCrew() });
    at('/delivery/crew');
    await screen.findByTestId('crew-delivery');
    const before = vi.mocked(fetch).mock.calls.length;
    await wait(31_000);
    expect(vi.mocked(fetch).mock.calls.length - before).toBe(3);
  });

  it('says that something was asked before once the person pauses, and never stops them', async () => {
    const sent = server({ 'GET /api/delivery/requests': listing(), 'POST /api/delivery/similar': { similar: [serverAlike(), serverAlike({ id: 'REQ-1002', title: 'Alumni mails', askedByName: '', mayOpen: false })] }, 'POST /api/delivery/requests': { request: serverDetail() } });
    at('/delivery/new');
    const title = await screen.findByTestId('live-title');
    fireEvent.change(title, { target: { value: 'Ev' } });
    await wait(1_000);
    fireEvent.change(title, { target: { value: 'Event' } });
    await wait(300);
    fireEvent.change(title, { target: { value: 'Event reminders' } });
    expect(sent).toEqual([]);
    await wait(700);
    expect(sent).toEqual([{ url: '/api/delivery/similar', body: { title: 'Event reminders', text: '' } }]);
    const rows = await screen.findAllByTestId('similar-request');
    expect(rows[0]).toHaveTextContent('REQ-1001 · Build · asked by Asha');
    expect(within(rows[0] as HTMLElement).getByRole('link')).toHaveAttribute('target', '_blank');
    expect(rows[1]).not.toHaveTextContent('asked by');
    expect(rows[1]).toHaveTextContent('Your product owner can tell you more about it.');
    expect(within(rows[1] as HTMLElement).queryByRole('link')).toBeNull();
    expect(screen.getByTestId('live-send')).toBeEnabled();
    fireEvent.change(title, { target: { value: '' } });
    await waitFor(() => expect(screen.queryByTestId('live-similar')).toBeNull());
  });

  it('stays quiet when nothing is alike, or the look fails', async () => {
    server({ 'GET /api/delivery/requests': listing(), 'POST /api/delivery/similar': { fail: 500, code: 'internal', message: 'Something went wrong.' } });
    at('/delivery/new');
    fireEvent.change(await screen.findByTestId('live-text'), { target: { value: 'Alumni forget the events they signed up for.' } });
    await wait(700);
    expect(screen.queryByTestId('live-similar')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
