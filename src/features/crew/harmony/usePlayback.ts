import { useCallback, useEffect, useRef, useState } from 'react';
import { frameDuration, type PlayFrame } from './playScript';

export interface Playback {
  index: number;
  playing: boolean;
  /** Changes on every navigation, so pulses re-fire even when revisiting a step. */
  nonce: number;
  start: () => void;
  toggle: () => void;
  back: () => void;
  next: () => void;
  stop: () => void;
}

/** "Play a request" state: steps through the frames on a timer; calls onFinish once per run at the last step. */
export function usePlayback(frames: PlayFrame[], onFinish: () => void): Playback {
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [nonce, setNonce] = useState(0);
  const finished = useRef(false);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  useEffect(() => {
    if (!playing || index < 0) return undefined;
    const f = frames[index];
    if (!f) return undefined;
    const t = window.setTimeout(() => {
      if (index < frames.length - 1) {
        setIndex(index + 1);
        setNonce((n) => n + 1);
      } else {
        setPlaying(false);
      }
    }, frameDuration(f));
    return () => window.clearTimeout(t);
  }, [playing, index, frames]);

  useEffect(() => {
    if (index === frames.length - 1 && index >= 0 && !finished.current) {
      finished.current = true;
      finishRef.current();
    }
  }, [index, frames.length]);

  const start = useCallback(() => {
    finished.current = false;
    setIndex(0);
    setPlaying(true);
    setNonce((n) => n + 1);
  }, []);
  const toggle = useCallback(() => {
    if (index < 0 || index >= frames.length - 1) {
      start();
      return;
    }
    setPlaying((p) => !p);
  }, [index, frames.length, start]);
  const back = useCallback(() => {
    setPlaying(false);
    setIndex((i) => Math.max(0, i - 1));
    setNonce((n) => n + 1);
  }, []);
  const next = useCallback(() => {
    setPlaying(false);
    setIndex((i) => Math.min(frames.length - 1, i + 1));
    setNonce((n) => n + 1);
  }, [frames.length]);
  const stop = useCallback(() => {
    setPlaying(false);
    setIndex(-1);
  }, []);

  return { index, playing, nonce, start, toggle, back, next, stop };
}
