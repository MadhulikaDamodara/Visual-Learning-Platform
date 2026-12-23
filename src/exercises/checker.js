/**
 * Output checking for coding exercises. Mirrors check() in backend/tests/test_exercises.py
 * (a test keeps them equal). Strategies are data, so new ones can be added without changing
 * exercises:
 *   io-tokens  same whitespace-separated tokens (line breaks and spacing do not matter)
 *   io-exact   same text, ignoring trailing newlines
 */
export const STRATEGIES = {
  'io-tokens': (actual, expected) => {
    const a = actual.split(/\s+/).filter(Boolean);
    const e = expected.split(/\s+/).filter(Boolean);
    return a.length === e.length && a.every((t, i) => t === e[i]);
  },
  'io-exact': (actual, expected) => actual.replace(/\n+$/, '') === expected.replace(/\n+$/, ''),
};

export function checkOutput(strategy, actual, expected) {
  const fn = STRATEGIES[strategy];
  if (!fn) throw new Error(`Unknown check strategy: ${strategy}`);
  return fn(actual ?? '', expected ?? '');
}

/** Statuses that mean "the program could not be judged" (not a wrong answer). */
export const NOT_JUDGED = new Set(['unavailable', 'rejected', 'internal_error', 'cancelled']);
