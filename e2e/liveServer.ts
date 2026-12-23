import { expect, type Page, type Route } from '@playwright/test';
import { serverActivity, serverCard } from '../src/features/delivery/deliveryFixtures';
import { ok, seatUser, signIn } from './session';

/** A stand-in for FlightDeck's server that remembers what was done, for the tests of the live requests. */

export const ONE = '**/api/delivery/requests/REQ-1001';
/** `act` is what comes after the request in the address, for example `code/decide`. */
export interface Sent { act: string; body: unknown }
export type Detail = Record<string, unknown>;

export const line = (id: number, name: string, text: string, over: object = {}): object => ({ ...(serverActivity[0] as object), id, at: new Date(Date.UTC(2026, 11, 23, 5, id)).toISOString(), kind: 'note', by: 'person', name, via: 'flightdeck', text, ...over });

/** Answers `REQ-1001` with where it stands now; each act moves it on the way the server would. */
export async function serve(page: Page, start: Detail, next: Record<string, Detail>, code?: object): Promise<Sent[]> {
  let now = start;
  const sent: Sent[] = [];
  const act = (r: Route) => {
    const name = new URL(r.request().url()).pathname.split('/REQ-1001/')[1] ?? '';
    sent.push({ act: name, body: r.request().postDataJSON() });
    now = next[name] ?? now;
    return r.fulfill(ok({ request: now }));
  };
  await page.route('**/api/radar/**', (r) => r.abort());
  await page.route('**/api/delivery/similar', (r) => r.fulfill(ok({ similar: [] })));
  await page.route('**/api/delivery/requests', (r) => r.fulfill(ok({ requests: [serverCard({ yourTurn: true })], activity: [{ ...(serverActivity[1] as object), title: 'Event reminders for alumni' }], agentsConnected: true, jiraConnected: true, can: { raise: true, seeAll: true } })));
  await page.route(ONE, (r) => r.fulfill(ok({ request: now })));
  await page.route(`${ONE}/*`, act);
  await page.route(`${ONE}/code/*`, act);
  await page.route(`${ONE}/code/*/*`, (r) => r.fulfill(ok(code)));
  await page.route(`${ONE}/documents/*/*`, (r) => {
    const [kind, version] = new URL(r.request().url()).pathname.split('/').slice(-2);
    return r.fulfill(ok({ kind, version: Number(version), format: kind === 'mockup' ? 'html' : 'markdown', body: kind === 'mockup' ? '<h1>Reminder settings</h1><script>document.title="ran"</script>' : '# Event reminders\n\n## 1. What is asked\n\n| ID | Requirement |\n|---|---|\n| R1 | Send a reminder |' }));
  });
  return sent;
}

/** Opens a screen as somebody, and collects what goes wrong in the page. */
export async function go(page: Page, route: string, persona: string, extra = ''): Promise<string[]> {
  // The same address twice would only move the hash, and the page would keep what it had loaded.
  await page.goto('about:blank');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signIn(page, seatUser(persona));
  await page.goto(`/?reset=1&motion=reduced&as=${persona}${extra}#${route}`);
  await expect(page.locator('main h1').first()).toBeVisible();
  return errors;
}

export const sideways = (page: Page): Promise<number> => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
