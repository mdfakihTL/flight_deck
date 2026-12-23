import { expect, test, type Page } from '@playwright/test';
import { later, ok, seatUser, signIn, SUPER, TOKEN } from './session';

/** The app as people get it: the server says demo data is off. Nothing made up may show, on any screen. */

const SCREENS: [string, string][] = [
  ['/welcome', 'rohan'],
  ['/', 'asha'],
  ['/', 'rajiv'],
  ['/', 'neha'],
  ['/requests', 'rohan'],
  ['/delivery', 'asha'],
  ['/delivery/new', 'asha'],
  ['/delivery/crew', 'sam'],
  ['/approvals', 'farah'],
  ['/crew', 'sam'],
  ['/crew/agents/poa', 'sam'],
  ['/crew/subagents', 'sam'],
  ['/team', 'sam'],
  ['/hangar', 'sam'],
  ['/rules', 'sam'],
  ['/memory', 'farah'],
  ['/memory?tab=fresh', 'farah'],
  ['/memory?tab=cards', 'farah'],
  ['/memory?tab=lessons', 'farah'],
  ['/budgets', 'neha'],
  ['/controls', 'vikram'],
  ['/automations', 'farah'],
  ['/audit', 'imran'],
  ['/scoreboard', 'rajiv'],
  ['/roadmap', 'rajiv'],
  ['/opportunity-radar', 'rohan'],
];

/** Request keys, demo controls and demo wording. "eg TDRF-1065" in a form's hint is a format example, not data. */
const MADE_UP = /\b(TDRF|CRM|LMS|FEES)-\d+|Skip the night|time machine|Next mission|First mission|demo floor|made-up demo|demo figure|sample data/i;

/** The server's own screens (Radar, live requests) are cut off: this checks what the page brings by itself. */
const cutOffLiveScreens = (page: Page) => page.route(/\/api\/(radar|delivery)\//, (r) => r.abort());

async function open(page: Page, route: string, persona: string, extra = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const radar = route.startsWith('/opportunity-radar');
  await signIn(page, radar ? SUPER : seatUser(persona));
  await cutOffLiveScreens(page);
  await page.goto(`/?reset=1&motion=reduced&session=${persona}&as=${persona}${extra}#${route}`);
  await expect(page.locator('main h1').first()).toBeVisible();
  return errors;
}

// Two halves per view, so no single test has to open every screen.
const HALF = Math.ceil(SCREENS.length / 2);
for (const depth of ['simple', 'expert']) {
  for (const [part, screens] of [SCREENS.slice(0, HALF), SCREENS.slice(HALF)].entries()) {
    test(`with the demo data off, no screen’s text shows made-up requests or demo wording (${depth}, part ${part + 1})`, async ({ page }) => {
      for (const [route, persona] of screens) {
        const errors = await open(page, route, persona, `&depth=${depth}`);
        const text = await page.locator('body').innerText();
        expect(text.match(MADE_UP)?.[0], `${route} as ${persona}`).toBeUndefined();
        expect(text, `${route} as ${persona}`).not.toContain('Used up');
        expect(errors, `${route} as ${persona}`).toEqual([]);
      }
    });
  }
}

test('the empty screens fit a phone: nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [route, persona] of [['/', 'neha'], ['/requests', 'rohan'], ['/delivery', 'asha'], ['/delivery/new', 'asha'], ['/delivery/crew', 'sam'], ['/budgets', 'neha'], ['/controls', 'vikram'], ['/memory', 'farah'], ['/scoreboard', 'rajiv'], ['/crew/agents/poa', 'sam']]) {
    await open(page, route, persona);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), route).toBeLessThanOrEqual(0);
  }
});

test('the empty app says what is missing and where real work goes', async ({ page }) => {
  await open(page, '/requests', 'rohan');
  await expect(page.getByText('No requests here yet')).toBeVisible();
  await page.getByRole('link', { name: 'Open Live requests' }).click();
  await expect(page).toHaveURL(/#\/delivery$/);

  await open(page, '/budgets', 'neha');
  await expect(page.getByText('Not set', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Used up', { exact: true })).toHaveCount(0);

  await open(page, '/controls', 'vikram');
  await expect(page.getByText('No projects connected yet')).toBeVisible();
  await expect(page.getByRole('note')).toContainText('does not stop the agents that work on live requests');

  await open(page, '/audit', 'imran');
  await expect(page.getByText('Nothing recorded yet')).toBeVisible();

  // On the agent page too: a pause here must not read as stopping the real agent.
  await open(page, '/crew/agents/poa', 'sam');
  await expect(page.getByRole('note')).toContainText('the agent itself keeps running as it is');
  await expect(page.getByText('Not rated yet')).toBeVisible();
});

test('old links to demo-only screens lead to the real ones', async ({ page }) => {
  await open(page, '/requests/new', 'asha');
  await expect(page).toHaveURL(/#\/delivery\/new$/);
  await open(page, '/opportunity-radar/understand', 'rohan');
  await expect(page).toHaveURL(/#\/opportunity-radar$/);
  await expect(page.getByTestId('radar-understand')).toHaveCount(0);
});

/** A stand-in server that keeps the switch, so a reload reads back what was saved. */
async function serverWithSwitch(page: Page, user: typeof SUPER | ReturnType<typeof seatUser>, start: boolean): Promise<{ asked: boolean[]; set: (on: boolean) => void }> {
  let demoData = start;
  const asked: boolean[] = [];
  await page.addInitScript(([key, token]) => {
    window.localStorage.setItem(key, JSON.stringify({ token, expiresAt: new Date(Date.now() + 3_600_000).toISOString() }));
  }, ['flightdeck:auth', TOKEN]);
  await cutOffLiveScreens(page);
  await page.route('**/api/auth/me', (r) => r.fulfill(ok({ user, expiresAt: later(), settings: { demoData } })));
  await page.route('**/api/admin/demo-data', (r) => {
    demoData = (r.request().postDataJSON() as { on: boolean }).on;
    asked.push(demoData);
    return r.fulfill(ok({ settings: { demoData } }));
  });
  return { asked, set: (on) => { demoData = on; } };
}

test('the super admin brings the demo data back and removes it again, from the account menu', async ({ page }) => {
  const server = await serverWithSwitch(page, SUPER, false);
  await page.goto('/?as=rohan&motion=reduced#/requests');
  await expect(page.getByText('No requests here yet')).toBeVisible();

  await page.getByTestId('seat-button').click();
  await page.getByRole('switch', { name: 'Demo data for everyone' }).click();
  await expect(page.getByText('TDRF-1042').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Skip the night/ })).toBeVisible();
  // The demo keeps its own saved session; it must still be there, and stay hidden, after the switch goes off.
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('flightdeck:session:v3') !== null), { timeout: 15_000 }).toBe(true);

  await page.getByTestId('seat-button').click();
  await page.getByRole('switch', { name: 'Demo data for everyone' }).click();
  await expect(page.getByText('No requests here yet')).toBeVisible();
  await expect(page.getByText('TDRF-1042')).toHaveCount(0);
  expect(await page.evaluate(() => window.localStorage.getItem('flightdeck:session:v3') !== null)).toBe(true);
  expect(server.asked).toEqual([true, false]);
});

test('a seat follows the server’s setting and cannot change it, by menu, link or browser storage', async ({ page }) => {
  const server = await serverWithSwitch(page, seatUser('sam'), false);
  await page.goto('/?motion=reduced&demo=1#/requests');
  await expect(page.getByText('No requests here yet')).toBeVisible();
  await page.getByTestId('seat-button').click();
  await expect(page.getByTestId('account-footer')).toBeVisible();
  await expect(page.getByTestId('demo-data-switch')).toHaveCount(0);

  // Editing the browser's copy doesn't help: the sign-in check puts the server's answer back.
  await page.evaluate(() => window.localStorage.setItem('flightdeck:demo-data', 'true'));
  await page.reload();
  await expect(page.getByText('No requests here yet')).toBeVisible();
  await expect(page.getByText('TDRF-1042')).toHaveCount(0);

  // The super admin turned it on elsewhere: this seat sees it from its next visit.
  server.set(true);
  await page.reload();
  await expect(page.getByText('TDRF-1042').first()).toBeVisible();
  expect(server.asked).toEqual([]);
});
