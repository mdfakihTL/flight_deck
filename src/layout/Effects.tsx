import { useEffect } from 'react';
import { useStore } from '../store/useStore';

/**
 * Drives the demo clock: real seconds → demo minutes. Ticks once a second normally (fewer
 * re-renders) and four times a second during the night fast-forward (smooth motion).
 */
export function SimClockDriver() {
  const advance = useStore((s) => s.actions.advanceReal);
  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') {
        last = performance.now();
        return;
      }
      const now = performance.now();
      const elapsed = (now - last) / 1000;
      const fastForward = Boolean(useStore.getState().clock.fastForwardTo);
      if (!fastForward && elapsed < 1) return;
      last = now;
      advance(Math.min(1.5, elapsed));
    }, 250);
    return () => window.clearInterval(id);
  }, [advance]);
  return null;
}

/** Applies Day / Night / Auto and reduced motion to <html>. */
export function ThemeEffect() {
  const theme = useStore((s) => s.prefs.theme);
  const reduce = useStore((s) => s.prefs.reduceMotion);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'night' || (theme === 'auto' && mq.matches);
      document.documentElement.dataset.theme = dark ? 'night' : 'day';
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => {
    document.documentElement.dataset.motion = reduce ? 'reduced' : 'full';
  }, [reduce]);
  return null;
}
