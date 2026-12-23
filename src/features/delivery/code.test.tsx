import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { serverBuild, serverCode, serverCodeFull, serverFindings, serverHidden, serverStory } from './deliveryFixtures';
import { at, ONE, server, setDepth, toastSays } from './deliveryTestKit';

afterEach(() => {
  vi.unstubAllGlobals();
  setDepth('simple');
});

const story = (ref: string): HTMLElement => {
  const row = screen.getAllByTestId('live-story').find((s) => s.getAttribute('data-ref') === ref);
  if (!row) throw new Error(`No story ${ref}`);
  return row;
};
const openStory = async (ref: string): Promise<HTMLElement> => {
  await screen.findByTestId('live-stories');
  fireEvent.click(within(story(ref)).getByRole('button', { expanded: false }));
  return story(ref);
};

describe('asking the Coding agent', () => {
  it('asks for one story with a note, and says what happens next', async () => {
    const sent = server({ [`GET ${ONE}`]: { request: serverBuild({}, { askCode: true }) }, [`POST ${ONE}/code`]: { request: serverBuild({ code: [serverCode({ status: 'asked', verdict: null, tests: null })] }, { askCode: true }) } });
    at('/delivery/REQ-1001');
    const row = await openStory('S1');
    fireEvent.click(within(row).getByTestId('code-ask-add-note'));
    fireEvent.change(within(row).getByTestId('code-ask-note'), { target: { value: 'Use the events table.' } });
    fireEvent.click(within(row).getByTestId('code-ask'));
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/code`, body: { refs: ['S1'], note: 'Use the events table.' } }]));
    expect(await within(story('S1')).findByTestId('code-status')).toHaveTextContent('The Coding agent has it.');
    expect(within(story('S1')).queryByTestId('code-ask')).toBeNull();
    expect(toastSays('The Coding agent has S1')).toBe(true);
  });

  it('asks for every open story at once, leaving out what is done or under way', async () => {
    const stories = [serverStory('S1', 'doing'), serverStory('S2', 'todo'), serverStory('S3', 'done'), serverStory('S4', 'todo')];
    const sent = server({ [`GET ${ONE}`]: { request: serverBuild({ stories, code: [serverCode({ status: 'written', verdict: null })] }, { askCode: true }) }, [`POST ${ONE}/code`]: { request: serverBuild() } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByRole('button', { name: 'Ask for all 2 open stories' }));
    await waitFor(() => expect(sent[0]?.body).toEqual({ refs: ['S2', 'S4'], note: '' }));
  });

  it('asks for no more stories at once than the server takes', async () => {
    const stories = Array.from({ length: 23 }, (_, i) => serverStory(`S${i + 1}`, 'todo'));
    const sent = server({ [`GET ${ONE}`]: { request: serverBuild({ stories }, { askCode: true }) }, [`POST ${ONE}/code`]: { request: serverBuild() } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByRole('button', { name: 'Ask for the first 20 open stories' }));
    await waitFor(() => expect((sent[0]?.body as { refs: string[] } | undefined)?.refs).toHaveLength(20));
  });

  it('is not offered to a seat that may not ask, nor by an older server', async () => {
    server({ [`GET ${ONE}`]: { request: serverBuild({ code: undefined }) } });
    at('/delivery/REQ-1001');
    const row = await openStory('S1');
    expect(within(row).queryByTestId('story-code')).toBeNull();
    expect(screen.queryByTestId('live-ask-all')).toBeNull();
  });

  it('says plainly when no repository is connected', async () => {
    server({ [`GET ${ONE}`]: { request: serverBuild({ repository: null, code: [serverCode({ ref: 'S2' }, { readRepository: false })] }, { askCode: true }) } });
    at('/delivery/REQ-1001');
    expect(within(await openStory('S1')).getByTestId('live-no-repository')).toHaveTextContent('No code repository is connected');
    expect(within(await openStory('S2')).getByTestId('code-blind')).toHaveTextContent('Written without seeing the project’s own code');
  });
});

describe('the code for a story', () => {
  it('opens by itself when it waits for this person, and a failed verdict is only passed over with a reason', async () => {
    const code = [serverCode({ verdict: 'fail', canDecide: true, tests: serverFindings.tests }, { findings: serverFindings })];
    const sent = server({ [`GET ${ONE}`]: { request: serverBuild({ code, toReview: 1, yourTurn: true }) }, [`POST ${ONE}/code/decide`]: { request: serverBuild({ code: [serverCode({ status: 'approved', decidedBy: 'Farah' })] }) } });
    at('/delivery/REQ-1001');
    const row = within(await screen.findByTestId('story-code'));
    expect(screen.getByRole('heading', { name: 'There is code for you to review' })).toBeInTheDocument();
    expect(within(screen.getByTestId('live-reviews')).getByRole('button', { name: 'The code for S1' })).toBeInTheDocument();
    expect(row.getByTestId('code-verdict')).toHaveTextContent('found something wrong. The code was read, not run.4 tests: 2 met, 1 not met, 1 cannot tell.');
    expect(row.getByTestId('code-verdict')).toHaveTextContent('1 serious security finding.');
    expect(row.getAllByTestId('code-requirement').map((x) => x.getAttribute('data-verdict'))).toEqual(['not_met', 'met']);
    expect(row.getAllByTestId('code-security').map((x) => x.getAttribute('data-severity'))).toEqual(['high', 'low']);
    expect(row.getByText('A page nobody asked for.', { exact: false })).toBeInTheDocument();
    fireEvent.click(row.getByTestId('code-pick-approve'));
    fireEvent.click(row.getByTestId('code-approve'));
    expect(row.getByRole('alert')).toHaveTextContent('Say in a few words why this code is right as it is');
    expect(sent).toEqual([]);
    fireEvent.change(row.getByTestId('code-note'), { target: { value: 'The unique index stops a second one.' } });
    fireEvent.click(row.getByTestId('code-approve'));
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/code/decide`, body: { ref: 'S1', version: 1, approve: true, note: 'The unique index stops a second one.' } }]));
    await waitFor(() => expect(within(story('S1')).getByTestId('code-pill')).toHaveTextContent('Code approved'));
  });

  it('asks what to change before it goes back', async () => {
    const sent = server({ [`GET ${ONE}`]: { request: serverBuild({ code: [serverCode({ canDecide: true })] }) }, [`POST ${ONE}/code/decide`]: { fail: 409, code: 'stale', message: 'There is a newer version.' } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('code-pick-changes'));
    fireEvent.click(screen.getByTestId('code-changes'));
    expect(screen.getByRole('alert')).toHaveTextContent('Say what to change');
    fireEvent.change(screen.getByTestId('code-note'), { target: { value: 'No tests.' } });
    fireEvent.click(screen.getByTestId('code-changes'));
    await waitFor(() => expect(sent[0]?.body).toMatchObject({ approve: false, note: 'No tests.' }));
    await waitFor(() => expect(toastSays('There is a newer version.')).toBe(true));
    expect(screen.getByDisplayValue('No tests.')).toBeInTheDocument();
  });

  it('says there was nothing to check against, never "0 of 0"', async () => {
    const none = { met: 0, notMet: 0, cannotTell: 0, total: 0 };
    server({ [`GET ${ONE}`]: { request: serverBuild({ code: [serverCode({ verdict: 'unsure', tests: none }, { findings: { summary: '', tests: none, requirements: [], security: [], unasked: [] } })] }) } });
    at('/delivery/REQ-1001');
    const said = within(await openStory('S1')).getByTestId('code-verdict');
    expect(said).toHaveTextContent('Nothing to check against');
    expect(said).not.toHaveTextContent('0 met');
  });

  it('keeps every version, and only acts on the newest', async () => {
    const code = [serverCode({ status: 'changes_requested', verdict: 'fail' }), serverCode({ version: 2, status: 'approved', autoRound: 1, decidedBy: 'Farah', decidedVia: 'jira', note: 'Good.' })];
    const sent = server({ [`GET ${ONE}`]: { request: serverBuild({ code }, { openPull: true }) }, [`POST ${ONE}/code/pull`]: { request: serverBuild({ code: [serverCode({ version: 2, status: 'approved', pullUrl: 'https://github.example/pull/7' })] }) } });
    at('/delivery/REQ-1001');
    const row = await openStory('S1');
    expect(within(row).getByTestId('code-status')).toHaveTextContent('Approved by Farah in Jira: “Good.” Flight Control asked for this version by itself');
    fireEvent.change(within(row).getByTestId('code-version'), { target: { value: '1' } });
    expect(within(row).getByTestId('code-status')).toHaveTextContent('The Testing agent found something wrong, so it went back');
    expect(within(row).queryByTestId('code-pull')).toBeNull();
    fireEvent.change(within(row).getByTestId('code-version'), { target: { value: '2' } });
    fireEvent.click(within(row).getByTestId('code-pull'));
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/code/pull`, body: { ref: 'S1' } }]));
    const link = await within(story('S1')).findByTestId('code-pull-link');
    expect(link).toHaveAttribute('href', 'https://github.example/pull/7');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('gives a story back to people', async () => {
    const sent = server({ [`GET ${ONE}`]: { request: serverBuild({ code: [serverCode({ status: 'asked', verdict: null, tests: null })] }, { askCode: true }) }, [`POST ${ONE}/code/stop`]: { request: serverBuild({ code: [serverCode({ status: 'stopped', decidedBy: 'Dev' })] }, { askCode: true }) } });
    at('/delivery/REQ-1001');
    fireEvent.click(within(await openStory('S1')).getByTestId('code-stop'));
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/code/stop`, body: { ref: 'S1' } }]));
    expect(await screen.findByText('Taken back by Dev. People build this story.')).toBeInTheDocument();
    expect(screen.getByTestId('code-ask')).toHaveTextContent('Ask the Coding agent again');
  });

  it('tells a seat that does not see code', async () => {
    server({ [`GET ${ONE}`]: { request: serverBuild({ repository: null, code: [serverCode({}, null)] }) } });
    at('/delivery/REQ-1001');
    const row = await openStory('S1');
    expect(within(row).getByTestId('code-not-shown')).toBeInTheDocument();
    expect(within(row).queryByTestId('code-read')).toBeNull();
    expect(within(row).queryByTestId('live-no-repository')).toBeNull();
  });
});

describe('reading the files', () => {
  const open = async (hidden: object[] | null) => {
    server({ [`GET ${ONE}`]: { request: serverBuild({ code: [serverCode()] }) }, [`GET ${ONE}/code/S1/1`]: serverCodeFull(hidden) });
    at('/delivery/REQ-1001');
    const row = await openStory('S1');
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes('/code/'))).toBe(false);
    fireEvent.click(within(row).getByTestId('code-read'));
    return within(await screen.findByTestId('code-viewer'));
  };

  it('loads them when asked, and shows their words as text', async () => {
    const viewer = await open(null);
    expect(await viewer.findByTestId('code-content')).toHaveTextContent('export const hours = 24; <b>not bold</b>');
    expect(viewer.getByTestId('code-content').querySelector('b')).toBeNull();
    fireEvent.click(viewer.getByRole('button', { name: /src\/app\.ts/ }));
    expect(viewer.getByTestId('code-content')).toHaveTextContent('start();');
    expect(viewer.queryByRole('radio', { name: /Hidden tests/ })).toBeNull();
  });

  it('shows the hidden tests only where the server sent them', async () => {
    const viewer = await open([serverHidden]);
    fireEvent.click(await viewer.findByRole('radio', { name: 'Hidden tests (1)' }));
    expect(viewer.getByTestId('code-hidden')).toHaveTextContent('Not metT1: A second reminder is refused');
    expect(viewer.queryByTestId('code-content')).toBeNull();
  });

  it('says why when they cannot be opened', async () => {
    server({ [`GET ${ONE}`]: { request: serverBuild({ code: [serverCode()] }) }, [`GET ${ONE}/code/S1/1`]: { fail: 404, code: 'not_found', message: 'No such code.' } });
    at('/delivery/REQ-1001');
    fireEvent.click(within(await openStory('S1')).getByTestId('code-read'));
    expect(await screen.findByText('No such code.')).toBeInTheDocument();
  });
});
