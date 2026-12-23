import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { serverCrew } from './crewFixtures';
import { serverBuild, serverCode, serverHomes, serverPlace } from './deliveryFixtures';
import { at, ONE, server, setDepth, toastSays } from './deliveryTestKit';

afterEach(() => {
  vi.unstubAllGlobals();
  setDepth('simple');
});

const unmade = { made: false, repository: null, url: null, branch: null, madeBy: null, madeAt: null, remembered: [] };
const page = (over: Record<string, unknown> = {}, can = {}) => {
  const sent = server({ [`GET ${ONE}`]: { request: serverBuild(over, can) }, [`POST ${ONE}/repository`]: { request: serverBuild({ codePlace: serverPlace() }) } });
  at('/delivery/REQ-1001');
  return sent;
};

describe('where the code lives', () => {
  it('links to the repository, and shows what the agents are told', async () => {
    page({ codePlace: serverPlace(), homes: serverHomes() });
    const card = await screen.findByTestId('live-code-place');
    expect(within(card).getByTestId('place-link')).toHaveAttribute('href', 'https://github.example/tle/visitor-log');
    expect(card).toHaveTextContent('Work starts from the branch main.');
    expect(within(card).getByTestId('place-remembered')).toHaveTextContent('S1 pushed to the branch feature/REQ-1001-S1.');
    expect(within(card).queryByTestId('place-make')).toBeNull();
    expect(within(card).queryByTestId('place-team-memory')).toBeNull();
  });

  it('makes it with one press', async () => {
    const sent = page({ codePlace: serverPlace(unmade), homes: serverHomes(), repository: null }, { makeRepository: true });
    fireEvent.click(await screen.findByTestId('place-make-button'));
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/repository`, body: {} }]));
    expect(await screen.findByTestId('place-link')).toBeInTheDocument();
    expect(toastSays('Private repository made on GitHub')).toBe(true);
  });

  it('takes another name, and only a name that works', async () => {
    const sent = page({ codePlace: serverPlace(unmade), homes: serverHomes(true, true) }, { makeRepository: true });
    fireEvent.click(await screen.findByTestId('place-change'));
    fireEvent.change(screen.getByTestId('place-name'), { target: { value: 'Front desk' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Use a name like visitor-log');
    expect(screen.getByTestId('place-make-button')).toBeDisabled();
    fireEvent.change(screen.getByTestId('place-name'), { target: { value: 'front-desk' } });
    fireEvent.click(screen.getByRole('radio', { name: /In-house AWS/ }));
    fireEvent.click(screen.getByTestId('place-make-button'));
    await waitFor(() => expect(sent[0]?.body).toEqual({ name: 'front-desk', home: 'aws' }));
  });

  it('offers the place that works when the chosen one is not connected', async () => {
    const sent = page({ codePlace: serverPlace({ ...unmade, home: 'aws', homeName: 'In-house AWS (CodeCommit)', connected: false }), homes: serverHomes() }, { makeRepository: true });
    expect(await screen.findByTestId('place-line')).toHaveTextContent('FlightDeck is not connected to it yet');
    expect(screen.getByRole('radio', { name: /not connected/ })).toBeDisabled();
    fireEvent.click(screen.getByTestId('place-make-button'));
    await waitFor(() => expect(sent[0]?.body).toEqual({ home: 'github' }));
  });

  it('is not there for work on what TLE already has, nor from an older server', async () => {
    page({ codePlace: undefined, homes: undefined });
    await screen.findByTestId('live-stories');
    expect(screen.queryByTestId('live-code-place')).toBeNull();
  });

  it('says to push to the place it lives in', async () => {
    page({ codePlace: serverPlace({ home: 'aws', homeName: 'In-house AWS (CodeCommit)' }), code: [serverCode({ status: 'approved', decidedBy: 'Farah' })] }, { openPull: true });
    const row = (await screen.findAllByTestId('live-story'))[0] as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { expanded: false }));
    expect(within(row).getByTestId('code-pull')).toHaveTextContent('Push to CodeCommit for review');
  });
});

describe('what an agent looked up by itself', () => {
  const run = (tools: unknown) => ({ id: 2, agent: 'flightdeck-coder', job: 'code', status: 'ok', error: null, tries: 1, memory: null, context: null, past: null, tools, ms: 9_000, at: '2026-12-23T04:00:00.000Z' });
  it('is on record with each job', async () => {
    setDepth('expert');
    page({ runs: [run([{ tool: 'read_code_file', plain: 'Reads a file in the project’s repository', ok: true, input: 'src/app.ts' }, { tool: 'look_up_table', plain: 'Looks up a table', ok: false, input: 'users' }]), run([]), run(undefined)] });
    fireEvent.click(await screen.findByRole('button', { name: /The full record/ }).catch(() => screen.getByTestId('agent-runs')));
    const rows = within(screen.getByTestId('agent-runs')).getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('2 look-ups');
    expect(rows[0]).toHaveTextContent('Reads a file in the project’s repository: src/app.ts');
    expect(rows[0]).toHaveTextContent('Looks up a table: users (no answer)');
    expect(rows[1]).toHaveTextContent('Nothing: it had enough');
    expect(rows[2]).toHaveTextContent('Not shown to your seat');
  });
});

describe('the orchestrator’s page', () => {
  it('shows each agent’s tools and its own instructions, and the new projects', async () => {
    setDepth('expert');
    server({ 'GET /api/delivery/crew': serverCrew() });
    at('/delivery/crew');
    const coder = (await screen.findAllByTestId('crew-agent'))[1] as HTMLElement;
    expect(within(coder).getByTestId('crew-tools')).toHaveTextContent('Reads a file in the project’s repositoryread_code_file, used 3 times this week');
    expect(within(coder).getByTestId('crew-tools')).toHaveTextContent('Looks up a table (not connected)');
    expect(within(coder).getByTestId('crew-instructions')).toHaveTextContent('You are FlightDeck Coder: the developer of the crew.');
    const projects = screen.getByTestId('crew-projects');
    expect(projects).toHaveTextContent('GitHub: connected');
    expect(projects).toHaveTextContent('In-house AWS (CodeCommit): not connected');
    expect(within(screen.getByTestId('crew-project')).getByRole('link')).toHaveAttribute('href', 'https://github.example/tle/visitor-log');
  });
  it('stays as it was with an older server', async () => {
    server({ 'GET /api/delivery/crew': serverCrew({ homes: undefined, projects: undefined, agents: [] }) });
    at('/delivery/crew');
    await screen.findByTestId('crew-control');
    expect(screen.queryByTestId('crew-projects')).toBeNull();
  });
});
