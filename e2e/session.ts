import type { Page } from '@playwright/test';

/** A stand-in sign-in token: e2e never talks to a real FlightDeck API. */
export const TOKEN = `fd_${'e'.repeat(43)}`;
export const ROLE_OF: Record<string, string> = {
  asha: 'requester', rohan: 'product_owner', kabir: 'developer', farah: 'tech_lead', ishita: 'qa', vikram: 'manager',
  rajiv: 'head_of_tech', neha: 'finance', sam: 'admin', imran: 'security', meera: 'cloud',
};
export const SUPER = { id: 99, username: 'superadmin', displayName: 'Super admin', role: 'super_admin', personaId: null, superAdmin: true };
export const seatUser = (persona: string) => ({ id: 1, username: persona, displayName: persona, role: ROLE_OF[persona], personaId: persona, superAdmin: false });
export const ok = (data: unknown) => ({ json: { success: true, data } });
export const later = () => new Date(Date.now() + 3_600_000).toISOString();

/**
 * Hold a signed-in session in the browser, for one user. `demoData` is what the server says about the
 * made-up demo data; the browser starts out remembering the same, as it does after a first visit.
 */
export async function signIn(page: Page, user: typeof SUPER | ReturnType<typeof seatUser>, demoData = false): Promise<void> {
  await page.addInitScript(([key, token, demo]) => {
    window.localStorage.setItem(key, JSON.stringify({ token, expiresAt: new Date(Date.now() + 3_600_000).toISOString() }));
    window.localStorage.setItem('flightdeck:demo-data', demo);
  }, ['flightdeck:auth', TOKEN, JSON.stringify(demoData)]);
  await page.route('**/api/auth/me', (r) => r.fulfill(ok({ user, expiresAt: later(), settings: { demoData } })));
}
