import { expect, test, type Locator, type Page } from '@playwright/test';
import { serverAlike, serverCrew } from '../src/features/delivery/crewFixtures';
import { serverActivity, serverBuild, serverCard, serverCode, serverCodeFull, serverDetail, serverFindings, serverHidden, serverRelease, serverSmoke, serverSteps, serverStory } from '../src/features/delivery/deliveryFixtures';
import { go, serve, sideways } from './liveServer';
import { ok } from './session';

/** From the stories to an accepted release, and the orchestrator: the real screens against a stand-in server. */

const REQUEST = '/delivery/REQ-1001';
const VIEWS = ['&depth=simple', '&depth=expert', '&depth=expert&theme=night'];
const SITES = ['https://test.example', 'https://uat.example'];

const story = (page: Page, ref: string): Locator => page.locator(`[data-testid="live-story"][data-ref="${ref}"]`);
async function openStory(page: Page, ref: string): Promise<Locator> {
  const row = story(page, ref);
  const head = row.getByRole('button', { expanded: false }).first();
  if (await head.count()) await head.click();
  return row;
}
const failed = (over: Record<string, unknown> = {}): Record<string, unknown> => serverCode({ verdict: 'fail', tests: serverFindings.tests, ...over }, { findings: serverFindings });

test('a developer asks for the code of one story, with the keyboard alone', async ({ page }) => {
  const asked = serverBuild({ code: [serverCode({ status: 'asked', verdict: null, tests: null }, null)], waiting: { by: 'agent', who: 'Coding agent', what: 'The Coding agent writes the code for S1.', since: new Date().toISOString(), working: true, problem: null, stopped: false } }, { askCode: true });
  const sent = await serve(page, serverBuild({}, { askCode: true }), { code: asked });
  const errors = await go(page, REQUEST, 'kabir');
  const row = story(page, 'S1');
  await row.getByRole('button', { expanded: false }).first().focus();
  await page.keyboard.press('Enter');
  await row.getByTestId('code-ask-add-note').press('Enter');
  await row.getByTestId('code-ask-note').fill('Use the events table.');
  await row.getByTestId('code-ask').press('Enter');
  await expect(row.getByTestId('code-status')).toContainText('The Coding agent has it.');
  await expect(row.getByTestId('code-ask')).toHaveCount(0);
  expect(sent).toEqual([{ act: 'code', body: { refs: ['S1'], note: 'Use the events table.' } }]);
  expect(errors).toEqual([]);
});

test('a reviewer reads code that failed its check, and can only approve it with a reason', async ({ page }) => {
  const waits = serverBuild({ yourTurn: true, toReview: 1, code: [failed({ canDecide: true })] });
  const approved = serverBuild({ code: [failed({ status: 'approved', decidedBy: 'Farah', decidedVia: 'flightdeck', note: 'The unique index stops a second one.' })] });
  const sent = await serve(page, waits, { 'code/decide': approved }, serverCodeFull());
  const errors = await go(page, REQUEST, 'farah');
  const row = story(page, 'S1');
  await expect(row.getByTestId('code-verdict')).toContainText('The code was read, not run.');

  await row.getByTestId('code-read').click();
  const viewer = page.getByTestId('code-viewer');
  await expect(viewer.getByTestId('code-content')).toContainText('<b>not bold</b>');
  await expect(viewer.getByTestId('code-content').locator('b')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);

  await row.getByTestId('code-pick-approve').click();
  await row.getByTestId('code-approve').click();
  await expect(row.getByRole('alert')).toContainText('Say in a few words why this code is right as it is');
  expect(sent).toEqual([]);
  await row.getByTestId('code-note').fill('The unique index stops a second one.');
  await row.getByTestId('code-approve').click();
  await expect(row.getByTestId('code-pill')).toHaveText('Code approved');
  expect(sent).toEqual([{ act: 'code/decide', body: { ref: 'S1', version: 1, approve: true, note: 'The unique index stops a second one.' } }]);
  expect(errors).toEqual([]);
});

test('QA sees what the hidden tests found; a developer is not even told there is more', async ({ page }) => {
  await serve(page, serverBuild({ code: [failed()] }), {}, serverCodeFull([serverHidden]));
  await go(page, REQUEST, 'ishita');
  await (await openStory(page, 'S1')).getByTestId('code-read').click();
  await page.getByRole('radio', { name: 'Hidden tests (1)' }).click();
  await expect(page.getByTestId('code-hidden')).toContainText('A second reminder is refused');

  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await serve(page, serverBuild({ code: [failed()] }), {}, serverCodeFull(null));
  await go(page, REQUEST, 'kabir');
  await (await openStory(page, 'S1')).getByTestId('code-read').click();
  await expect(page.getByTestId('code-content')).toBeVisible();
  await expect(page.getByTestId('code-viewer').getByText(/hidden/i)).toHaveCount(0);
});

test('a smoke test runs against the chosen test site, and says what failed', async ({ page }) => {
  const before = serverBuild({ checkTargets: SITES }, { runChecks: true });
  await serve(page, before, {});
  let answer: () => void = () => undefined;
  const held = new Promise<void>((done) => { answer = done; });
  const asked: unknown[] = [];
  await page.route('**/api/delivery/requests/REQ-1001/check', async (r) => {
    asked.push(r.request().postDataJSON());
    await held;
    await r.fulfill(ok({ request: serverBuild({ checkTargets: SITES, checks: [serverSmoke(false)] }, { runChecks: true }) }));
  });
  const errors = await go(page, REQUEST, 'ishita', '&depth=expert');
  await page.getByTestId('check-target').selectOption(SITES[1] ?? '');
  await page.getByTestId('check-smoke').click();
  await expect(page.getByTestId('check-status')).toContainText('It takes up to half a minute.');
  await expect(page.getByTestId('check-load')).toBeDisabled();
  answer();
  const row = page.getByTestId('live-check').first();
  await expect(row).toHaveAttribute('data-passed', 'false');
  await expect(row.getByTestId('smoke-steps')).toContainText('It answered 502 instead of 200.');
  await expect(page.getByTestId('check-load')).toBeEnabled();
  expect(asked).toEqual([{ kind: 'smoke', target: SITES[1] }]);
  expect(errors).toEqual([]);
});

test('QA sends one story back with a reason, and accepts the result the next time', async ({ page }) => {
  const SINCE = '2026-12-23T04:00:00.000Z';
  const back = serverBuild({ stories: [serverStory('S1', 'done'), serverStory('S2', 'doing')], storyCount: { done: 1, total: 2 } });
  const sent = await serve(page, serverRelease({ yourTurn: true }, { release: true }), { release: back });
  await go(page, REQUEST, 'ishita');
  await page.getByTestId('release-read-test-plan').click();
  await expect(page.getByTestId('doc-body')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByTestId('release-back').click();
  await page.getByTestId('release-story-S2').check();
  await page.getByTestId('release-note').fill('No mail arrives.');
  await page.getByTestId('release-send-back').click();
  await expect(page.locator('[data-testid="life-step"][data-state="now"]')).toHaveAttribute('data-stage', 'build');

  await page.unrouteAll({ behavior: 'ignoreErrors' });
  const done = serverDetail({ stage: 'done', stageLabel: 'Done', lifecycle: serverSteps('done'), waiting: { by: 'nobody', who: '', what: '', since: SINCE, working: false, problem: null, stopped: false } });
  const again = await serve(page, serverRelease({ yourTurn: true }, { release: true }), { release: done });
  await go(page, REQUEST, 'ishita');
  await expect(page.getByTestId('release-accept')).toHaveCount(0);
  await page.getByTestId('release-pick-accept').click();
  await page.getByTestId('release-accept').click();
  await expect(page.getByTestId('release-decide')).toHaveCount(0);
  expect([...sent, ...again].map((x) => x.body)).toEqual([
    { version: 2, approve: false, note: 'No mail arrives.', reopen: ['S2'], since: SINCE },
    { version: 2, approve: true, note: '', reopen: [], since: SINCE },
  ]);
});

test('while someone types, earlier requests like it show, and sending stays possible', async ({ page }) => {
  await serve(page, serverDetail(), {});
  const looks: unknown[] = [];
  await page.route('**/api/delivery/similar', (r) => {
    looks.push(r.request().postDataJSON());
    return r.fulfill(ok({ similar: [serverAlike(), serverAlike({ id: 'REQ-0990', title: 'Reminders by SMS', askedByName: '', mayOpen: false })] }));
  });
  const errors = await go(page, '/delivery/new', 'asha');
  await page.getByTestId('live-title').pressSequentially('Event reminders', { delay: 40 });
  const found = page.getByTestId('similar-request');
  await expect(found).toHaveCount(2);
  await expect(found.nth(0).getByRole('link')).toHaveAttribute('href', /#\/delivery\/REQ-1001$/);
  await expect(found.nth(1).getByRole('link')).toHaveCount(0);
  await expect(found.nth(1)).not.toContainText('asked by');
  await expect(page.getByTestId('live-send')).toBeEnabled();
  expect(looks).toEqual([{ title: 'Event reminders', text: '' }]);
  expect(errors).toEqual([]);
});

test('the orchestrator page is one click from the live requests, and leads to what is stuck', async ({ page }) => {
  await serve(page, serverDetail(), {});
  await page.route('**/api/delivery/crew', (r) => r.fulfill(ok(serverCrew())));
  const errors = await go(page, '/delivery', 'farah');
  await page.locator('main').getByRole('link', { name: 'Orchestrator' }).click();
  await expect(page).toHaveURL(/#\/delivery\/crew$/);
  await expect(page.getByTestId('crew-control')).toContainText('14 of 400');
  await expect(page.locator('nav[aria-label="Main"] [aria-current="page"]')).toHaveText(/Orchestrator/);
  await expect(page.getByTestId('crew-delivery').getByTestId('crew-agent')).toHaveCount(3);
  await page.getByTestId('crew-watch-item').first().getByRole('link').click();
  await expect(page).toHaveURL(/#\/delivery\/REQ-1001$/);
  expect(errors).toEqual([]);
});

test('a requester has no orchestrator page: not in the menu, and by link it says so', async ({ page }) => {
  await serve(page, serverDetail(), {});
  await go(page, '/delivery/crew', 'asha');
  await expect(page.getByTestId('crew-control')).toHaveCount(0);
  await expect(page.locator('main h1').first()).toHaveText('Orchestrator isn’t on your seat');
  await expect(page.locator('nav[aria-label="Main"]').getByRole('link', { name: 'Orchestrator' })).toHaveCount(0);
});

test('an older server, without code, tests or a release step, still gives a whole page', async ({ page }) => {
  const without = (row: Record<string, unknown>, keys: readonly string[]) => Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k)));
  const old = { ...without(serverBuild(), ['code', 'checks', 'checkTargets', 'repository', 'toReview', 'duplicateOf']), can: { answer: false, decide: false, hold: true, cancel: false, reopen: false, retry: false, change: false, moveStories: true } };
  await serve(page, old, {});
  await page.route('**/api/delivery/requests', (r) => r.fulfill(ok({ requests: [without(serverCard(), ['toReview', 'duplicateOf'])], activity: serverActivity, agentsConnected: true, jiraConnected: true, can: { raise: true, seeAll: true } })));
  const errors = await go(page, REQUEST, 'kabir');
  await expect(page.getByTestId('live-story')).toHaveCount(3);
  await openStory(page, 'S1');
  await expect(page.getByTestId('story-code')).toHaveCount(0);
  await expect(page.getByTestId('checks-run')).toHaveCount(0);
  await page.goto('/#/delivery');
  await expect(page.getByTestId('live-row').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('code, the release and the orchestrator fit a 375 px phone in both views and in the dark', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 812 });
  const long = 'src/features/reminders/a-very-long-folder-name/that-never-ends/reminderSchedulerWithALongName.ts';
  const wide = failed({ canDecide: true });
  const build = serverBuild({ yourTurn: true, toReview: 1, checkTargets: SITES, checks: [serverSmoke(false)], code: [{ ...wide, inside: { ...(wide.inside as object), files: [{ path: long, action: 'new', lines: 900 }] } }] }, { askCode: true, moveStories: true, runChecks: true });
  for (const extra of VIEWS)
    for (const [route, detail] of [[REQUEST, build], [REQUEST, serverRelease({ yourTurn: true, checkTargets: SITES }, { release: true, runChecks: true })], ['/delivery/crew', serverDetail()]] as const) {
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await serve(page, detail, {}, serverCodeFull());
      await page.route('**/api/delivery/crew', (r) => r.fulfill(ok(serverCrew())));
      const errors = await go(page, route, 'farah', extra);
      await expect(page.getByTestId(route === REQUEST ? 'live-stories' : 'crew-delivery')).toBeVisible();
      expect(await sideways(page), `${route} ${extra}`).toBeLessThanOrEqual(0);
      expect(errors, `${route} ${extra}`).toEqual([]);
    }
});
