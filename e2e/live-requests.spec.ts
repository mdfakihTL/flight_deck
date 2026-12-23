import { expect, test } from '@playwright/test';
import { serverActivity, serverBack, serverBuild, serverDetail, serverQuestion, serverSteps, serverStory } from '../src/features/delivery/deliveryFixtures';
import { go, line, serve, sideways } from './liveServer';
import { ok, signIn, SUPER } from './session';

/** The live requests: the real screens, with a stand-in for FlightDeck's server that remembers what was done. */

test('a product owner finds the request, reads the BRD and approves it; the page moves on by itself', async ({ page }) => {
  const approved = serverDetail({ stage: 'interview', lifecycle: serverSteps('interview'), activity: [...serverActivity, line(3, 'Rohan', 'Approved the BRD, version 1.', { kind: 'approved' })] });
  const sent = await serve(page, serverDetail({ yourTurn: true }, { decide: true }), { decide: approved });
  const errors = await go(page, '/delivery', 'rohan');
  await page.getByTestId('live-yours').getByTestId('live-row').click();
  await expect(page).toHaveURL(/#\/delivery\/REQ-1001$/);
  await expect(page.locator('[data-testid="life-step"][data-state="now"]')).toHaveAttribute('data-stage', 'brd_review');

  await page.getByTestId('doc-read-brd').click();
  await expect(page.getByTestId('doc-body').getByRole('cell', { name: 'Send a reminder' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('doc-body')).toHaveCount(0);

  // One press never decides: first the choice, then the button that names it.
  await expect(page.getByTestId('live-approve')).toHaveCount(0);
  await page.getByTestId('live-pick-approve').click();
  await page.getByTestId('live-approve').click();
  await expect(page.locator('[data-testid="life-step"][data-state="now"]')).toHaveAttribute('data-stage', 'interview');
  await expect(page.getByTestId('activity-line').first()).toContainText('Approved the BRD, version 1.');
  expect(sent).toEqual([{ act: 'decide', body: { doc: 'brd', version: 1, approve: true, note: '' } }]);
  expect(errors).toEqual([]);
});

test('an approval that was not meant is taken back, and the changes are asked for with the keyboard', async ({ page }) => {
  const waiting = serverDetail({ yourTurn: true }, { decide: true });
  const approved = serverDetail({ stage: 'interview', lifecycle: serverSteps('interview'), back: [serverBack()] });
  const sent = await serve(page, waiting, { decide: approved, back: waiting });
  const errors = await go(page, '/delivery/REQ-1001', 'rohan');
  await page.getByTestId('live-pick-approve').click();
  await page.getByTestId('live-approve').click();
  await expect(page.getByTestId('live-back')).toContainText('Rohan approved the BRD');
  await page.getByTestId('live-back-open').click();
  await expect(page.getByRole('dialog')).toContainText('Nothing is lost.');
  await page.getByTestId('back-go').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Nothing is chosen any more: the arrow keys move between yes and no, and neither sends anything.
  const approve = page.getByRole('radio', { name: /Approve the BRD/ });
  await expect(approve).not.toBeChecked();
  await approve.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: /Ask for changes/ })).toBeChecked();
  await page.keyboard.press('Tab');
  await page.keyboard.type('Say what happens on holidays');
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('live-changes')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => sent.map((s) => s.act)).toEqual(['decide', 'back', 'decide']);
  expect(sent[1]?.body).toEqual({ to: 'brd_review', seen: '2', note: '' });
  expect(sent[2]?.body).toMatchObject({ approve: false, note: 'Say what happens on holidays' });
  expect(errors).toEqual([]);
});

test('going back fits a phone, with everything it says', async ({ page }) => {
  const back = [serverBack({ to: 'design_review', label: 'Approve the architecture', by: 'Farah', drops: ['2 stories, with the test plan and the release plan', 'the work on S1, which has started'], keeps: ['the approved BRD'], needsReason: true }), serverBack({ drops: ['the architecture, version 1, which was approved', '2 stories, with the test plan and the release plan', 'the work on S1, which has started'], keeps: ['3 design decisions people made'], needsReason: true })];
  await serve(page, serverBuild({ back }), {});
  for (const width of [390, 1280, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    await go(page, '/delivery/REQ-1001', 'farah');
    expect(await sideways(page), String(width)).toBeLessThanOrEqual(0);
    await page.getByTestId('live-back-open').click();
    await page.getByRole('radio', { name: /Approve the BRD/ }).focus();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('back-drops')).toContainText('The architecture, version 1, which was approved');
    await expect(page.getByTestId('back-go')).toBeDisabled();
    await page.getByTestId('back-why').fill('The BRD misses the hostel fees.');
    await expect(page.getByTestId('back-go')).toBeInViewport();
    const box = await page.getByRole('dialog').evaluate((d) => ({ over: d.scrollWidth - d.clientWidth, right: d.getBoundingClientRect().right - window.innerWidth }));
    expect(box.over, String(width)).toBeLessThanOrEqual(0);
    expect(box.right, String(width)).toBeLessThanOrEqual(0);
  }
});

test('the mockup shows as a picture of the screen: nothing in it can run', async ({ page }) => {
  await serve(page, serverDetail(), {});
  await go(page, '/delivery/REQ-1001', 'farah');
  await page.getByTestId('doc-read-mockup').click();
  await expect(page.frameLocator('[data-testid="mockup-frame"]').getByRole('heading', { name: 'Reminder settings' })).toBeVisible();
  expect(await page.title()).not.toBe('ran');
});

test('a developer answers the Architecture agent’s questions with the keyboard', async ({ page }) => {
  const asking = serverDetail({ stage: 'interview', lifecycle: serverSteps('interview'), yourTurn: true, questions: [serverQuestion('7')] }, { answer: true });
  const sent = await serve(page, asking, { answer: serverDetail({ stage: 'interview', lifecycle: serverSteps('interview') }) });
  await go(page, '/delivery/REQ-1001', 'kabir');
  await page.getByRole('radio', { name: /New database/ }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('radio', { name: /New database/ })).toBeChecked();
  await page.getByTestId('live-send-answers').click();
  await expect(page.getByTestId('live-question')).toHaveCount(0);
  expect(sent[0]?.body).toEqual({ answers: [{ questionId: '7', selected: ['New database'], other: '' }], assumeRest: false });
});

test('a story moves here, and what was done in Jira shows as done in Jira', async ({ page }) => {
  const at = (status: string, more: object[] = []) => serverDetail({ stage: 'build', lifecycle: serverSteps('build'), stories: [serverStory('S1', status), serverStory('S2', 'review')], storyCount: { done: 0, total: 2 }, activity: [...serverActivity, ...more] }, { moveStories: true });
  await serve(page, at('todo', [line(3, 'Kabir', 'Moved S2 to In review.', { kind: 'moved', via: 'jira' })]), { story: at('doing', [line(3, 'Kabir', 'Moved S2 to In review.', { kind: 'moved', via: 'jira' }), line(4, 'Kabir', 'Moved S1 to In progress.', { kind: 'moved' })]) });
  await go(page, '/delivery/REQ-1001', 'kabir', '&depth=expert');
  await page.getByLabel('Status of S1').selectOption('doing');
  await expect(page.getByTestId('activity-line').first()).toContainText('Moved S1 to In progress.');
  await page.getByTestId('activity').getByRole('radio', { name: 'From Jira' }).click();
  await expect(page.getByTestId('activity-line')).toHaveCount(2);
  await expect(page.getByTestId('activity-line').first()).toContainText('in Jira');
});

test('live screens fit a phone and hold up in both views and in the dark', async ({ page }) => {
  await serve(page, serverDetail({ yourTurn: true, stories: [serverStory('S1', 'todo')] }, { decide: true, hold: true, cancel: true, change: true }), {});
  await page.setViewportSize({ width: 390, height: 844 });
  for (const extra of ['&depth=simple', '&depth=expert', '&depth=expert&theme=night'])
    for (const route of ['/delivery', '/delivery/new', '/delivery/REQ-1001']) {
      const errors = await go(page, route, 'rohan', extra);
      expect(await sideways(page), `${route} ${extra}`).toBeLessThanOrEqual(0);
      expect(errors, route).toEqual([]);
    }
});

test('only the super admin links Jira people to seats', async ({ page }) => {
  await page.route('**/api/delivery/jira', (r) => r.fulfill(ok({ connected: true, missing: [], problem: null, projectKey: 'FDT', projectUrl: 'https://jira.example/browse/FDT', webhook: false, everySeconds: 60, seats: [{ id: 3, name: 'Rohan', role: 'product_owner' }], people: [{ accountId: 'acc-1', name: 'R. Kumar', userId: null }], state: { lastOkAt: new Date().toISOString(), lastError: null, lastErrorAt: null } })));
  await page.route('**/api/delivery/jira/people', (r) => r.fulfill(ok(r.request().postDataJSON())));
  await go(page, '/jira-link', 'sam');
  await expect(page.locator('main h1').first()).toHaveText('Only the super admin can open this');
  await signIn(page, SUPER);
  await page.goto('/?reset=1&motion=reduced&session=super&as=sam#/jira-link');
  await expect(page.getByTestId('jira-pill')).toContainText('In step');
  await page.getByLabel('Seat of R. Kumar').selectOption('3');
  await expect(page.getByLabel('Seat of R. Kumar')).toHaveValue('3');
});
