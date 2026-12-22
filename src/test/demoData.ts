import { vi } from 'vitest';

const KEY = 'flightdeck:demo-data';

// Tests using this load most of the app again; on a busy machine that alone can pass the usual 5 seconds.
vi.setConfig({ testTimeout: 30_000 });

/** The demo data switch is read once, when the app loads: set it, then import the modules under test afresh. */
export function setDemoDataForImports(on: boolean): void {
  window.localStorage.setItem(KEY, JSON.stringify(on));
  vi.resetModules();
}

/** Back to what every unit test starts with (test/setup.ts). */
export function restoreDemoData(): void {
  setDemoDataForImports(true);
}
