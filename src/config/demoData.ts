import { KEYS, readJson, writeJson } from '../store/persist';

/**
 * The one switch for the app's dummy (demo) data. It lives on FlightDeck's server, is the same for
 * everyone, and only the super admin can change it (their account menu → "Demo data").
 *
 * OFF by default: FlightDeck starts empty. No made-up requests, approvals, budgets, run history,
 * project graph or sample radar cards, the clock is the real one, and the demo-only controls are hidden.
 * Nothing was deleted: the demo data still lives in src/data and comes back when the switch is ON.
 *
 * The server sends the switch with every sign-in check. This browser remembers the last answer, so the
 * page knows it before anything is drawn. The copy here is only a memory, never a permission: if someone
 * edits it, the next sign-in check puts the server's answer back before any screen opens.
 */
export const DEMO_DATA: boolean = readJson<unknown>(KEYS.demoData) === true;

/**
 * Take the server's answer. If this page was loaded for the other one, remember it and load again, so one
 * page load is all demo or all real, never a mix. Returns true when the page is about to reload.
 */
export function adoptDemoData(on: boolean, reload: () => void = () => window.location.reload()): boolean {
  if (on === DEMO_DATA) return false;
  // Storage blocked: the answer would be forgotten and the page would reload forever. Stay as we are.
  if (!writeJson(KEYS.demoData, on) || readJson<unknown>(KEYS.demoData) !== on) return false;
  reload();
  return true;
}
