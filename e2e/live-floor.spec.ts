import { expect, test, type Page } from '@playwright/test';
import { serverDoc, serverMessage, serverRequest } from '../src/test/floorFixtures';
import { openLive, serveFloor, sideways, type Act, type Answer } from './floorServer';
import { later, ok, seatUser, SUPER, TOKEN } from './session';

/** The app as people get it: demo data off, and the same screens filled by FlightDeck's server (a stand-in here). */

const SCREENS: [string, string][] = [
  ['/welcome', 'rohan'], ['/', 'asha'], ['/', 'rohan'], ['/', 'rajiv'], ['/requests', 'rohan'], ['/requests/new', 'asha'], ['/requests/REQ-1001', 'rohan'], ['/approvals', 'rohan'], ['/crew', 'sam'],
  ['/crew/agents/specs', 'sam'], ['/crew/agents/security', 'sam'], ['/crew/subagents', 'sam'], ['/team', 'sam'], ['/hangar', 'sam'], ['/rules', 'sam'], ['/memory', 'farah'], ['/memory?tab=fresh', 'farah'],
  ['/memory?tab=cards', 'farah'], ['/memory?tab=lessons', 'farah'], ['/budgets', 'neha'], ['/controls', 'vikram'], ['/automations', 'farah'], ['/audit', 'imran'], ['/scoreboard', 'rajiv'], ['/roadmap', 'rajiv'],
];
/** Demo keys, demo controls and demo wording. "eg TDRF-1065" in a form's hint is a format example, not data. */
const MADE_UP = /\b(TDRF|CRM|LMS|FEES)-\d+|Skip the night|Skip ahead|time machine|Next mission|First mission|demo floor|made-up demo|demo figure|sample data/i;
/** Agents and screens that are gone for good. */
const GONE = /POA agent|Architecture Agent|Live requests|Orchestrator/;

const HALF = Math.ceil(SCREENS.length / 2);
for (const depth of ['simple', 'expert'] as const) {
  for (const filled of [false, true]) {
    for (const [part, screens] of [SCREENS.slice(0, HALF), SCREENS.slice(HALF)].entries()) {
      test(`every screen is honest and fits at 390, 1280 and 1920 px (${depth}, ${filled ? 'one request' : 'nothing yet'}, part ${part + 1})`, async ({ page }) => {
        await serveFloor(page, filled ? serverRequest({ title: 'Remind alumni of the events they signed up for, by email and on the portal', branch: 'feature/req-1001-remind-alumni-of-the-events-they-signed-up-for' }) : null);
        for (const [route, persona] of screens.filter(([to]) => filled || to !== '/requests/REQ-1001')) {
          const where = `${route} as ${persona}`;
          const errors = await openLive(page, route, persona, `&depth=${depth}`);
          await expect(page.getByText('Asking FlightDeck’s server…')).toHaveCount(0);
          const text = await page.locator('body').innerText();
          expect(text.match(MADE_UP)?.[0], where).toBeUndefined();
          expect(text.match(GONE)?.[0], where).toBeUndefined();
          for (const width of [390, 1280, 1920]) {
            await page.setViewportSize({ width, height: 900 });
            expect(await sideways(page), `${where} at ${width}px`).toBeLessThanOrEqual(1);
          }
          expect(errors, where).toEqual([]);
        }
      });
    }
  }
}

const NEEDS = [
  { id: 'n1', text: 'Remind alumni of an event the day before', tag: 'new', evidence: 'Nothing like it was found.', picked: true },
  { id: 'n2', text: 'Show past events', tag: 'exists', evidence: 'Alumni portal, My events.', picked: false },
];
const DOCS = { a7: { format: 'markdown', body: '# Request write-up\n\nAlumni **forget** events.' }, a8: { format: 'html', body: '<h2>Tomorrow: Alumni meet</h2>' } };

/** The stand-in agents: what each action of a person leads to. */
function pipeline(a: Act): Answer | undefined {
  const base = { requesterId: 'asha', artifacts: [serverDoc(7, 'tdrf_item', { title: 'Request write-up', by: 'requirements' }), serverDoc(8, 'mockup', { title: 'Reminder mockup', by: 'uxui', format: 'html' })] };
  if (a.act === 'raise') return serverRequest({ ...base, stepId: 'intake', stepState: 'working', artifacts: [], messages: [serverMessage(1, { from: 'asha', to: 'intake' })] });
  if (a.act === 'pick') return serverRequest({ ...base, stepId: 'research', stepState: 'working', artifacts: [] });
  if (a.act === 'gate' && a.body.gate === 'H1') return serverRequest({ ...base, stepId: 'spec', stepState: 'working' }, { takeBack: { gate: 'H1', stage: 'h1' } });
  if (a.act === 'back') return serverRequest({ ...base, stepId: 'h1' });
  if (a.act === 'gate' && a.body.gate === 'H2') return serverRequest({ ...base, stepId: 'h2', approvals: [{ signatureKey: 'business', personaId: 'rohan', role: 'product_owner', at: Date.now(), choice: 'Approve' }] });
  if (a.act === 'build') return serverRequest({ ...base, stepId: 'h3', stepState: 'readback', builderId: 'kabir', branch: 'feature/req-1001-reminders' });
  if (a.act === 'confirm') return serverRequest({ ...base, stepId: 'build', stepState: 'working', buildWay: 'B', builderId: 'kabir', branch: 'feature/req-1001-reminders' });
  return undefined;
}

test('one request goes from a message to the Coding agent, on the same screens as the demo', async ({ page }) => {
  const server = await serveFloor(page, null, pipeline, DOCS);

  // Asha asks; Intake reads (this takes the time it takes), then she picks.
  const errors = await openLive(page, '/requests', 'asha');
  await expect(page.getByText('No requests yet')).toBeVisible();
  await page.goto(page.url().replace('#/requests', '#/requests/new'));
  await page.locator('textarea').first().fill('Alumni forget the events they signed up for. Remind them the day before, and show past events.');
  await page.getByRole('button', { name: 'Send to Intake' }).click();
  await expect(page.getByText('Intake is reading…')).toBeVisible();
  await expect.poll(() => server.acts.map((a) => a.act)).toEqual(['raise']);
  server.now({ stepId: 'h0', stepState: 'waiting', candidates: NEEDS });
  await expect(page.getByText('We found 2 things in your message')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Submit 1 item' }).click();
  await expect(page.getByText('1 item submitted').first()).toBeVisible();
  expect(server.acts[1].body).toEqual({ ids: ['n1'] });

  // Rohan reads the write-up and opens it, thinks again, and opens it once more.
  server.now({ stepId: 'h1', stepState: 'waiting', candidates: undefined, artifacts: [serverDoc(7, 'tdrf_item', { title: 'Request write-up', by: 'requirements' })] });
  errors.push(...(await openLive(page, '/requests/REQ-1001', 'rohan')));
  await page.getByRole('button', { name: /Request write-up/ }).first().click();
  await expect(page.getByRole('dialog').getByText('forget')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('radio', { name: 'Open it' }).check();
  await page.getByRole('button', { name: 'Confirm: Open it' }).click();
  await expect(page.getByText('Passed', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Take back the last decision' }).click();
  await page.getByRole('button', { name: 'Take it back' }).click();
  await expect(page.getByRole('radio', { name: 'Open it' })).not.toBeChecked();

  // H2 needs two people: his signature is in, and he is not asked again.
  server.now({ stepId: 'h2', stepState: 'waiting' }, { takeBack: null });
  await page.reload();
  await page.getByRole('radio', { name: 'Approve' }).check();
  await page.getByRole('button', { name: 'Confirm: Approve' }).click();
  await expect(page.getByText(/Your signature is in already/)).toBeVisible();

  // Kabir hands the build to the Coding agent, which reads back first.
  server.now({ stepId: 'h3', stepState: 'waiting', approvals: [] });
  errors.push(...(await openLive(page, '/requests/REQ-1001', 'kabir')));
  await page.getByRole('button', { name: '/agent build' }).click();
  await expect(page.getByText('The Coding agent is reading the spec pack').first()).toBeVisible();
  server.now({ stepState: 'waiting', awaitingConfirm: true, messages: [serverMessage(9, { type: 'READBACK', from: 'coding', to: 'kabir', text: 'I will add one nightly job and its mail.' })] });
  await expect(page.getByText('I will add one nightly job and its mail.').first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: '/confirm' }).click();
  await expect(page.getByText('Agents at work')).toBeVisible();

  expect(server.acts.map((a) => a.act)).toEqual(['raise', 'pick', 'gate', 'back', 'gate', 'build', 'confirm']);
  expect(server.acts.every((a) => a.seat === undefined)).toBe(true);
  expect(errors).toEqual([]);
});

test('a stopped request stands where it stopped, and nowhere looks live', async ({ page }) => {
  const at = Date.now() - 95 * 60_000;
  await serveFloor(page, serverRequest({ stepId: 'test', status: 'not_taken', stepState: 'done', outcome: 'Stopped', stepStartedAt: at, messages: [serverMessage(1), serverMessage(2, { type: 'ACK', to: 'asha', text: 'Stopped by Farah Siddiqui: repo not present', at })] }, { canStop: false, canReopen: true }));
  const errors = await openLive(page, '/requests/REQ-1001', 'asha', '&depth=simple');
  await expect(page.getByRole('heading', { name: 'This request was stopped' })).toBeVisible();
  const stages = page.getByRole('list', { name: 'Milestones' }).getByRole('listitem');
  await expect(stages.nth(3)).toContainText('stopped here');
  await expect(stages.nth(4)).toHaveAttribute('data-state', 'todo');
  await expect(page.getByRole('group', { name: 'How it ended' })).toContainText('Step 11 of 15: Test in dev, promote to UAT');
  await expect(page.getByText('repo not present').first()).toBeVisible();
  await expect(page.getByText(/has landed|Everyone involved was told/)).toHaveCount(0);
  await openLive(page, '/requests', 'asha', '&depth=simple');
  await expect(page.getByText('Stopped at step 11 of 15')).toBeVisible();
  await openLive(page, '/', 'asha', '&depth=simple');
  await expect(page.getByText(/^Stopped at step 11 of 15, /)).toBeVisible();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await sideways(page), `${width}px`).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});

test('a refusal is shown in the server’s words, and an agent that gave up is started again', async ({ page }) => {
  const server = await serveFloor(page, serverRequest(), (a) => (a.act === 'gate' ? { refuse: { status: 409, code: 'stale', message: 'This gate opened again after you looked.' } } : serverRequest({ stepId: 'spec', stepState: 'working' })));
  await openLive(page, '/requests/REQ-1001', 'rohan');
  await page.getByRole('radio', { name: 'Open it' }).check();
  await page.getByRole('button', { name: 'Confirm: Open it' }).click();
  await expect(page.getByText('This gate opened again after you looked.')).toBeVisible();

  server.now({ stepId: 'spec', stepState: 'hold', holdReason: 'Stopped after 3 tries: the model did not answer.' }, { canRetry: true });
  await openLive(page, '/requests/REQ-1001', 'farah');
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByText('Agents at work')).toBeVisible();
  expect(server.acts.slice(-1)[0]).toMatchObject({ act: 'hold', body: { on: false } });
});

test('a question Flight Control acts on is answered in two steps, with a word if you like', async ({ page }) => {
  const question = { fromAgentId: 'devops', toRole: 'developer', text: 'How did the release go?', options: ['It is live and healthy', 'It went wrong: we rolled back'], fixed: true, askedAt: 77 };
  const server = await serveFloor(page, serverRequest({ stepId: 'release', stepState: 'question', builderId: 'kabir', question }), () => serverRequest({ stepId: 'close', stepState: 'done', status: 'closed' }));
  await openLive(page, '/requests/REQ-1001', 'kabir');
  await page.getByRole('radio', { name: 'It is live and healthy' }).check();
  expect(server.acts).toEqual([]);
  await page.getByRole('textbox', { name: 'A word about it' }).fill('Since 4 PM.');
  await page.getByRole('button', { name: 'Send: It is live and healthy' }).click();
  await expect.poll(() => server.acts.map((a) => [a.act, a.body])).toEqual([['answer', { text: 'It is live and healthy. Since 4 PM.', askedAt: 77 }]]);
});

test('several needs stay in one request, and new packages are read before the approval, on a phone too', async ({ page }) => {
  const needs = ['Sign in with a demo account', 'Show who is signed in', 'Put it on Vercel'].map((text, n) => ({ id: `n${n}`, text, tag: 'new', evidence: 'Nothing like it was found.', picked: true }));
  const packages = [
    { name: 'next', version: '16.5.3', why: 'The script “dev” runs it' }, { name: '@types/react-dom', version: '19.3.0', why: 'Types for react-dom, which brings none of its own' },
    { name: 'a-package-with-quite-a-long-name-nobody-knows', version: null, why: 'Used in src/app/(dashboard)/bookings/my-bookings/page.tsx', warning: 'npm does not know it.' },
  ];
  const server = await serveFloor(page, serverRequest({ stepId: 'h0', candidates: needs }, { canKeepTogether: true }), (a) => (a.act === 'pick' ? serverRequest({ stepId: 'research', stepState: 'working' }) : undefined));
  await page.setViewportSize({ width: 390, height: 900 });
  const errors = await openLive(page, '/requests/REQ-1001', 'asha');
  await expect(page.getByRole('button', { name: 'Submit 3 items' })).toBeVisible();
  await page.getByRole('radio', { name: /Keep together as one request/ }).check();
  expect(await sideways(page)).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: 'Submit as one request' }).click();
  await expect(page.getByText('Submitted as one request')).toBeVisible();
  expect(server.acts.slice(-1)[0]).toMatchObject({ act: 'pick', body: { ids: ['n0', 'n1', 'n2'], together: true } });

  server.now({ stepId: 'h4', stepState: 'waiting', status: 'in_review', builderId: 'kabir', buildWay: 'B', touchedBy: ['asha', 'kabir'] }, { packages, serious: [{ severity: 'high', file: 'package.json', problem: 'npm does not know it.' }] });
  for (const [route, width] of [['/requests/REQ-1001', 390], ['/approvals', 390], ['/approvals', 1280]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await openLive(page, route, 'farah');
    await expect(page.getByRole('region', { name: 'New packages' })).toContainText('Approving adds 2 new packages');
    await expect(page.getByRole('region', { name: 'Serious findings' })).toBeVisible();
    expect(await sideways(page), `${route} at ${width}px`).toBeLessThanOrEqual(1);
  }
  await page.screenshot({ path: test.info().outputPath('approvals.png'), fullPage: true });
  expect(errors).toEqual([]);
});

test('without FlightDeck’s server the page says so, and comes back by itself', async ({ page }) => {
  let up = false;
  await serveFloor(page, serverRequest());
  await page.route(/\/api\/floor$/, (r) => (up ? r.fallback() : r.abort()));
  await openLive(page, '/requests', 'rohan');
  await expect(page.getByRole('alert')).toBeVisible();
  up = true;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Event reminders for alumni').first()).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('the super admin signs in the seat they sit in, and finds the Jira link in the account menu only', async ({ page }) => {
  const server = await serveFloor(page, serverRequest(), () => serverRequest({ stepId: 'spec', stepState: 'working' }));
  await page.route('**/api/delivery/jira**', (r) => r.abort());
  await openLive(page, '/requests/REQ-1001', 'rohan', '', true);
  await page.getByRole('radio', { name: 'Open it' }).check();
  await page.getByRole('button', { name: 'Confirm: Open it' }).click();
  await expect(page.getByText('Passed', { exact: true }).first()).toBeVisible();
  expect(server.acts[0].seat).toBe('rohan');
  await expect(page.locator('nav[aria-label="Main"]').getByText(/Jira/)).toHaveCount(0);
  await page.getByTestId('seat-button').click();
  await page.getByRole('link', { name: /Jira/ }).click();
  await expect(page.getByTestId('jira-link-page')).toBeVisible();
});

/** A stand-in server that keeps the demo-data switch, so a reload reads back what was saved. */
async function serverWithSwitch(page: Page, user: typeof SUPER | ReturnType<typeof seatUser>): Promise<{ asked: boolean[]; set: (on: boolean) => void }> {
  let demoData = false;
  const asked: boolean[] = [];
  await page.addInitScript(([key, token]) => {
    window.localStorage.setItem(key, JSON.stringify({ token, expiresAt: new Date(Date.now() + 3_600_000).toISOString() }));
  }, ['flightdeck:auth', TOKEN]);
  await serveFloor(page, null);
  await page.route('**/api/auth/me', (r) => r.fulfill(ok({ user, expiresAt: later(), settings: { demoData } })));
  await page.route('**/api/admin/demo-data', (r) => {
    demoData = (r.request().postDataJSON() as { on: boolean }).on;
    asked.push(demoData);
    return r.fulfill(ok({ settings: { demoData } }));
  });
  return { asked, set: (on) => { demoData = on; } };
}

test('the super admin brings the demo data back and removes it again, from the account menu', async ({ page }) => {
  const server = await serverWithSwitch(page, SUPER);
  await page.goto('/?as=rohan&motion=reduced#/requests');
  await expect(page.getByText('No requests yet')).toBeVisible();
  await page.getByTestId('seat-button').click();
  await page.getByRole('switch', { name: 'Demo data for everyone' }).click();
  await expect(page.getByText('TDRF-1042').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Skip the night/ })).toBeVisible();
  await page.getByTestId('seat-button').click();
  await page.getByRole('switch', { name: 'Demo data for everyone' }).click();
  await expect(page.getByText('No requests yet')).toBeVisible();
  await expect(page.getByText('TDRF-1042')).toHaveCount(0);
  expect(server.asked).toEqual([true, false]);
});

test('a seat follows the server’s setting and cannot change it, by menu, link or browser storage', async ({ page }) => {
  const server = await serverWithSwitch(page, seatUser('sam'));
  await page.goto('/?motion=reduced&demo=1#/requests');
  await expect(page.getByText('No requests yet')).toBeVisible();
  await page.getByTestId('seat-button').click();
  await expect(page.getByTestId('account-footer')).toBeVisible();
  await expect(page.getByTestId('demo-data-switch')).toHaveCount(0);
  await page.evaluate(() => window.localStorage.setItem('flightdeck:demo-data', 'true'));
  await page.reload();
  await expect(page.getByText('No requests yet')).toBeVisible();
  server.set(true);
  await page.reload();
  await expect(page.getByText('TDRF-1042').first()).toBeVisible();
  expect(server.asked).toEqual([]);
});

test('an old link to a screen that is gone leads to the board', async ({ page }) => {
  await serveFloor(page, null);
  await openLive(page, '/delivery/REQ-1001', 'rohan');
  await expect(page).toHaveURL(/#\/requests/);
});
