import { afterEach, describe, expect, it, vi } from 'vitest';
import { restoreDemoData, setDemoDataForImports } from '../test/demoData';

const KEY = 'flightdeck:demo-data';
const load = () => import('./demoData');

afterEach(() => {
  vi.restoreAllMocks();
  restoreDemoData();
});

describe('the demo data switch in the browser', () => {
  it('is off until the server has said otherwise', async () => {
    window.localStorage.clear();
    vi.resetModules();
    expect((await load()).DEMO_DATA).toBe(false);
  });

  it.each(['"on"', '1', '"true"', '{bad json', 'null'])('is off when the remembered answer is not a plain true: %s', async (raw) => {
    window.localStorage.setItem(KEY, raw);
    vi.resetModules();
    expect((await load()).DEMO_DATA).toBe(false);
  });

  it('cannot be turned on from the address bar', async () => {
    setDemoDataForImports(false);
    window.history.replaceState(null, '', '/?demo=1&demoData=on');
    expect((await load()).DEMO_DATA).toBe(false);
    window.history.replaceState(null, '', '/');
  });

  it('does nothing when the server agrees with what is on screen', async () => {
    setDemoDataForImports(false);
    const reload = vi.fn();
    expect((await load()).adoptDemoData(false, reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it.each([true, false])('takes a new answer from the server (%s): remembers it and loads the page again', async (on) => {
    setDemoDataForImports(!on);
    const reload = vi.fn();
    expect((await load()).adoptDemoData(on, reload)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    vi.resetModules();
    expect((await load()).DEMO_DATA).toBe(on);
  });

  it('never reloads in a loop when the browser cannot remember the answer', async () => {
    setDemoDataForImports(false);
    const { adoptDemoData } = await load();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'QuotaExceededError');
    });
    const reload = vi.fn();
    expect(adoptDemoData(true, reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('where "New request" goes', () => {
  it.each([
    [true, '/requests/new'],
    [false, '/delivery/new'],
  ])('demo data %s: %s', async (on, path) => {
    setDemoDataForImports(on);
    expect((await import('./newRequest')).NEW_REQUEST_PATH).toBe(path);
  });
});
