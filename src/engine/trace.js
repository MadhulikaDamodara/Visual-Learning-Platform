/**
 * Trace recording — the heart of the visualization engine.
 *
 * Every algorithm in `src/algorithms` is a *pure function* that runs the real
 * algorithm on an input and records a snapshot ("step") at each meaningful
 * operation. The player then simply moves an index through that array, which is
 * what makes Step Backward, scrubbing and exact code synchronisation possible.
 *
 * Step shape (all fields are plain data so steps can be compared in tests):
 * {
 *   line:     string | null  — key of the code line(s) executing (see codeMarkers.js)
 *   message:  string         — what happened and why, in plain language
 *   vars:     object         — algorithm variables to display (i, j, lo, hi …)
 *   state:    any            — data-structure snapshot consumed by the lesson's view
 *   counters: object         — running totals (comparisons, swaps …) at this step
 * }
 */

export const MAX_STEPS = 4000;

export class TraceLimitError extends Error {
  constructor() {
    super(`This input produces more than ${MAX_STEPS} steps. Please use a smaller input.`);
    this.name = 'TraceLimitError';
  }
}

/** Deep-copies plain JSON-like data so later mutation can't change a recorded step. */
export function snapshot(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(snapshot);
  const out = {};
  for (const k of Object.keys(value)) out[k] = snapshot(value[k]);
  return out;
}

/**
 * Creates a recorder.
 * @param {object} counters initial counter values, e.g. { comparisons: 0, swaps: 0 }
 */
export function createTrace(counters = {}) {
  const steps = [];
  const c = { ...counters };
  return {
    counters: c,
    steps,
    /** Increment a counter (default by 1). */
    count(name, by = 1) {
      c[name] = (c[name] ?? 0) + by;
    },
    /** Record one step. `state` and `vars` are deep-copied. */
    step({ line = null, message, vars = {}, state }) {
      if (steps.length >= MAX_STEPS) throw new TraceLimitError();
      steps.push({
        line,
        message,
        vars: snapshot(vars),
        state: snapshot(state),
        counters: { ...c },
      });
    },
  };
}
