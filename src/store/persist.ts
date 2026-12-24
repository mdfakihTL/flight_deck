/** localStorage helpers that never throw (private windows, blocked storage, file:// quirks). */

export const KEYS = {
  prefs: 'flightdeck:prefs',
  /** The demo floor's saved session. Kept apart from the live one, so neither ever shows the other's data. */
  session: 'flightdeck:session:v3',
  /** Saved session when the demo data is off. */
  liveSession: 'flightdeck:session:live:v2',
  /** The server's demo data switch, as this browser last heard it (config/demoData.ts). */
  demoData: 'flightdeck:demo-data',
  /** Screens whose Simple-view guide has been shown once. */
  guidesSeen: 'flightdeck:guides-seen',
} as const;

export function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* storage unavailable: nothing to remove */
  }
}

/** Call fn at most once every `ms`, always running the last call. */
export function throttle<A extends unknown[]>(fn: (...args: A) => void, ms: number): (...args: A) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let last: A | null = null;
  return (...args: A) => {
    last = args;
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      if (last) fn(...last);
    }, ms);
  };
}
