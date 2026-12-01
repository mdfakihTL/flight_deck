import { expect, test, type Page } from '@playwright/test';

/** Open FlightDeck fresh, as a persona, at a route. */
async function open(page: Page, route: string, persona = 'rohan', extra = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`/?reset=1&motion=reduced&as=${persona}${extra}#${route}`);
  await expect(page.locator('main h1').first()).toBeVisible();
  return errors;
}

const ROUTES: [string, string][] = [
  ['/welcome', 'rohan'],
  ['/', 'rohan'],
  ['/requests', 'rohan'],
  ['/requests/new', 'asha'],
  ['/requests/r-1042', 'ishita'],
  ['/approvals', 'farah'],
  ['/crew', 'sam'],
  ['/crew/agents/poa', 'sam'],
  ['/crew/subagents', 'sam'],
  ['/team', 'sam'],
  ['/hangar', 'sam'],
  ['/hangar/import', 'sam'],
  ['/rules', 'sam'],
  ['/memory', 'farah'],
  ['/budgets', 'neha'],
  ['/controls', 'vikram'],
  ['/audit', 'imran'],
  ['/scoreboard', 'rajiv'],
  ['/roadmap', 'rajiv'],
];

test('every screen renders with a heading and no errors', async ({ page }) => {
  for (const [route, persona] of ROUTES) {
    const errors = await open(page, route, persona);
    expect(errors, `${route} as ${persona}`).toEqual([]);
  }
});

test('in-app navigation never leaves a blank page', async ({ page }) => {
  await open(page, '/', 'sam');
  // The demo opens at Mon 8:50 AM; at 9 AM the night report covers the page. Hold the clock for this walk.
  await page.getByRole('button', { name: 'Pause the demo clock' }).click();
  const links = page.locator('nav[aria-label="Main"] a');
  const count = await links.count();
  for (let i = 0; i < count; i += 1) {
    const link = links.nth(i);
    const label = (await link.innerText()).split('\n')[0];
    await link.click();
    await expect(page.locator('main h1').first(), `after clicking ${label}`).toBeVisible({ timeout: 4000 });
  }
});

test('the Architecture Agent’s interview question can be answered by the tech lead', async ({ page }) => {
  await open(page, '/approvals', 'farah');
  await page.getByRole('button', { name: /Modular monolith \(recommended/ }).first().click();
  await expect(page.getByText('Answered', { exact: true }).first()).toBeVisible();
});

test('a wall stops the Hidden Test Writer from serving the Coding agent', async ({ page }) => {
  await open(page, '/crew/subagents', 'sam');
  const row = page.locator('#sub-hidden-test-writer');
  await row.locator('select').selectOption('coding');
  await row.getByRole('button', { name: 'Give' }).click();
  await expect(row.getByText(/Wall rule/).first()).toBeVisible();
});

test('a requester only sees the screens for their seat', async ({ page }) => {
  await open(page, '/', 'asha');
  const nav = page.locator('nav[aria-label="Main"]');
  await expect(nav.getByRole('link', { name: /^Requests/ })).toBeVisible();
  await expect(nav.getByRole('link', { name: /^Budgets/ })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: /^Hangar/ })).toHaveCount(0);
  await expect(nav.getByTestId('seat-screens')).toContainText('4 of 13 screens');
});

test('opening another seat’s screen offers a one-click seat switch', async ({ page }) => {
  await open(page, '/budgets', 'asha');
  await expect(page.locator('main h1').first()).toHaveText('Budgets isn’t on your seat');
  await page.getByRole('button', { name: /Neha Joshi/ }).click();
  await expect(page.locator('main h1').first()).not.toHaveText(/isn’t on your seat/);
  await expect(page.locator('nav[aria-label="Main"]').getByRole('link', { name: /^Budgets/ })).toBeVisible();
});

test('Expert view adds “Under the hood” to every screen; Simple view hides it', async ({ page }) => {
  await open(page, '/approvals', 'farah', '&depth=expert');
  const hood = page.getByRole('region', { name: 'Under the hood' });
  await expect(hood).toBeVisible();
  await expect(hood).toContainText('Step Functions');
  await page.getByRole('radiogroup', { name: 'How much detail' }).first().getByRole('radio', { name: 'Simple' }).click();
  await expect(hood).toHaveCount(0);
});

test('Ctrl + scroll zooms the project graph; a plain scroll does not', async ({ page }) => {
  await open(page, '/memory', 'farah');
  const map = page.getByRole('img', { name: /Project graph/ });
  const layer = page.getByTestId('atlas-zoom');
  await map.scrollIntoViewIfNeeded();
  const box = (await map.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -200);
  await expect(layer).toHaveAttribute('data-zoom', '1.00');
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -200);
  await page.keyboard.up('Control');
  await expect.poll(async () => Number(await layer.getAttribute('data-zoom'))).toBeGreaterThan(1.2);
});

test('hiding “Ask the graph” gives the map the full width', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await open(page, '/memory', 'farah');
  const map = page.getByRole('img', { name: /Project graph/ });
  const narrow = (await map.boundingBox())!.width;
  await page.getByRole('button', { name: /^Hide Ask the graph/ }).click();
  await expect.poll(async () => (await map.boundingBox())!.width).toBeGreaterThan(narrow + 300);
  await page.getByRole('button', { name: 'Ask the graph' }).click();
  await expect.poll(async () => (await map.boundingBox())!.width).toBeLessThan(narrow + 5);
});

test('the jump link finds the Hidden Test Writer even when a filter hides it', async ({ page }) => {
  await open(page, '/crew/subagents', 'sam');
  await page.getByRole('radiogroup', { name: 'Lane' }).getByRole('radio', { name: /^Build/ }).click();
  await expect(page.locator('#sub-hidden-test-writer')).toHaveCount(0);
  await page.getByRole('button', { name: 'Jump to the Hidden Test Writer' }).click();
  await expect(page.locator('#sub-hidden-test-writer')).toBeFocused();
});

test('a POA manifest imports as a draft agent', async ({ page }) => {
  await open(page, '/hangar/import', 'sam');
  const manifest = [
    'id = "frontend-mcp"',
    'name = "Frontend agent (MCP)"',
    'description = "Implements React UI changes."',
    'supported_task_types = ["UI_DEVELOPMENT", "TESTING"]',
    'permissions = ["read_repo", "write_worktree"]',
    'execution_mode = "isolated_worktree"',
    'reliability = 0.6',
    '[adapter]',
    'type = "mcp"',
    'config = { url = "https://agents.example.com/mcp", tool = "execute_task", auth_ref = "env:FRONTEND_AGENT_TOKEN" }',
  ].join('\n');
  await page.locator('textarea').first().fill(manifest);
  await page.getByRole('button', { name: /Add Frontend agent \(MCP\) to the floor/ }).click();
  await expect(page.getByText(/joined the crew/).first()).toBeVisible();
});

test('the PII Shield removes a phone number before Intake reads the message', async ({ page }) => {
  await open(page, '/requests/new', 'asha');
  await page.locator('textarea').first().fill('1) add a holiday calendar to the LMS 2) call Rahul on 9876543210 about receipts');
  await expect(page.getByText(/PII Shield/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Send to Intake' }).click();
  await expect(page.getByText(/We found/).first()).toBeVisible({ timeout: 8000 });
  await expect(page.getByText('9876543210')).toHaveCount(0);
});

test('skipping the night shows the morning report', async ({ page }) => {
  await open(page, '/', 'rohan');
  await page.getByRole('button', { name: /Skip the night/ }).first().click();
  await expect(page.getByText('Good morning. The work didn’t sleep.')).toBeVisible({ timeout: 30_000 });
});
