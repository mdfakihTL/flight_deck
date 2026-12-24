import { expect, type Page } from '@playwright/test';
import { serverFloor, serverRequest } from '../src/test/floorFixtures';
import { ok, seatUser, signIn, SUPER } from './session';

type Obj = Record<string, unknown>;

export interface Act {
  act: string;
  body: Obj;
  seat: string | undefined;
}

/** What the stand-in server does with a person's action: the request as it is afterwards, or a refusal. */
export type Answer = Obj | { refuse: { status: number; code: string; message: string } };

export interface FloorServer {
  acts: Act[];
  /** Change what the server knows, as an agent finishing its work would. */
  now: (over: Obj, live?: Obj) => void;
}

/**
 * A stand-in for the real floor on FlightDeck's server: it holds one request (or none) and answers the
 * browser's calls. No agent and no database is behind it, and nothing leaves this machine.
 */
export async function serveFloor(page: Page, start: Obj | null, onAct: (a: Act) => Answer | undefined = () => undefined, docs: Record<string, { format: string; body: string }> = {}): Promise<FloorServer> {
  let request = start;
  const acts: Act[] = [];
  await page.route('**/api/radar/**', (r) => r.abort());
  await page.route(/\/api\/floor/, (r) => {
    const url = new URL(r.request().url());
    const parts = url.pathname.split('/').slice(3);
    if (r.request().method() === 'GET') {
      if (parts[2] === 'documents') return r.fulfill(ok({ id: parts[3], ...docs[parts[3]] }));
      if (parts[0] === 'requests') return request ? r.fulfill(ok({ request, names: {} })) : r.fulfill({ status: 404, json: { success: false, error: { code: 'not_found', message: 'There is no such request.' } } });
      return r.fulfill(ok(serverFloor({ now: Date.now(), requests: request ? [request] : [], feed: [] })));
    }
    const a: Act = { act: parts[2] ?? (parts[0] === 'requests' ? 'raise' : 'settings'), body: (r.request().postDataJSON() ?? {}) as Obj, seat: r.request().headers()['x-flightdeck-seat'] };
    acts.push(a);
    const after = onAct(a);
    if (after && 'refuse' in after) {
      const { status, code, message } = after.refuse as { status: number; code: string; message: string };
      return r.fulfill({ status, json: { success: false, error: { code, message } } });
    }
    request = after ?? request;
    return r.fulfill(ok({ request, names: {} }));
  });
  return {
    acts,
    now: (over, live = {}) => {
      request = { ...serverRequest(request ?? {}), ...over, live: { ...((request?.live as Obj | undefined) ?? {}), ...live } };
    },
  };
}

/** Open the real floor (demo data off) at a route, as a seat's own account or as the super admin. */
export async function openLive(page: Page, route: string, persona: string, extra = '', superAdmin = false): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/net::ERR_FAILED|status of 4\d\d/.test(m.text())) errors.push(m.text());
  });
  await signIn(page, superAdmin ? SUPER : seatUser(persona));
  await page.goto(`/?motion=reduced&session=${superAdmin ? 'super-' : ''}${persona}&as=${persona}${extra}#${route}`);
  await expect(page.locator('main h1').first()).toBeVisible();
  return errors;
}

export const sideways = (page: Page): Promise<number> => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
