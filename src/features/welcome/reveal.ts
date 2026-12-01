import { useReducedMotion, type MotionProps } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useStore } from '../../store/useStore';

/** True when the viewport matches a media query (eg wide screens get a taller crew map). */
export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => (typeof window === 'undefined' ? false : window.matchMedia(query).matches));
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

/**
 * Scroll-reveal motion props. With reduced motion (device setting, the FlightDeck
 * preference or ?motion=reduced) content renders in place with no animation.
 */
export function useReveal(delay = 0, distance = 22): MotionProps {
  const osReduced = useReducedMotion();
  const prefReduced = useStore((s) => s.prefs.reduceMotion);
  if (osReduced || prefReduced) return {};
  return {
    initial: { opacity: 0, y: distance },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.2 },
    transition: { duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] },
  };
}

export function useCalm(): boolean {
  const osReduced = useReducedMotion();
  const prefReduced = useStore((s) => s.prefs.reduceMotion);
  return Boolean(osReduced || prefReduced);
}
