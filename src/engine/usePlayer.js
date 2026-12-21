import { useCallback, useEffect, useState } from 'react';

/** Delay between automatic steps at 1× speed (milliseconds). */
export const BASE_DELAY = 900;
export const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 4];

/**
 * Playback state machine over a recorded list of steps.
 * Because steps are pre-recorded, every control is just an index change.
 */
export function usePlayer(steps, { initialSpeed = 1 } = {}) {
  const total = steps.length;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(initialSpeed);
  const [prevSteps, setPrevSteps] = useState(steps);

  // A new trace (new input) always starts from the beginning, paused.
  // (Adjusting state during render is React's recommended alternative to an effect here.)
  if (steps !== prevSteps) {
    setPrevSteps(steps);
    setIndex(0);
    setPlaying(false);
  }

  // Playback stops by itself on the last step.
  const isPlaying = playing && index < total - 1;

  // Auto-advance while playing. Re-scheduled on every index/speed change, so a
  // speed change takes effect on the very next step.
  useEffect(() => {
    if (!isPlaying) return undefined;
    const t = setTimeout(() => setIndex((i) => Math.min(i + 1, total - 1)), BASE_DELAY / speed);
    return () => clearTimeout(t);
  }, [isPlaying, index, speed, total]);

  const goTo = useCallback((i) => {
    setIndex(Math.max(0, Math.min(total - 1, i)));
  }, [total]);

  const next = useCallback(() => { setPlaying(false); setIndex((i) => Math.min(i + 1, total - 1)); }, [total]);
  const prev = useCallback(() => { setPlaying(false); setIndex((i) => Math.max(i - 1, 0)); }, []);
  const reset = useCallback(() => { setPlaying(false); setIndex(0); }, []);
  const end = useCallback(() => { setPlaying(false); setIndex(Math.max(total - 1, 0)); }, [total]);
  const pause = useCallback(() => setPlaying(false), []);
  const play = useCallback(() => {
    if (total <= 1) return;
    setIndex((i) => (i >= total - 1 ? 0 : i)); // replay from the start when finished
    setPlaying(true);
  }, [total]);
  const toggle = useCallback(() => (isPlaying ? pause() : play()), [isPlaying, pause, play]);

  return {
    index,
    step: steps[index],
    total,
    playing: isPlaying,
    speed,
    setSpeed,
    play,
    pause,
    toggle,
    next,
    prev,
    reset,
    end,
    goTo,
    atStart: index === 0,
    atEnd: index >= total - 1,
  };
}
