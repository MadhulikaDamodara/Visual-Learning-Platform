/**
 * Practice questions generated from real traces. Because answers are computed
 * by running the same tracer the visualization uses, they cannot drift from
 * the algorithm.
 *
 * Question shape (shared with hand-written questions):
 * {
 *   id, type: 'mcq' | 'predict-next' | 'predict-output' | 'find-error' | 'trace',
 *   prompt, code?, options?: string[], answer: number | number[],
 *   explanation, hint
 * }
 *  - choice types: `answer` is the index of the correct option
 *  - 'trace': `answer` is a number list the student types (order matters)
 */
import { parseIntList } from '../engine/inputs';

/** Deterministic shuffle so a question looks the same on every visit. */
function shuffleWithAnswer(options, answerIndex, seed) {
  const idx = options.map((_, i) => i);
  let s = seed >>> 0 || 1;
  for (let i = idx.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) >>> 0;
    const j = s % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return { options: idx.map((i) => options[i]), answer: idx.indexOf(answerIndex) };
}

const hash = (str) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/**
 * "What happens next?" — pick a step and offer the true next step's message
 * among messages from other points of the same trace.
 * @param pickIndex (steps) => index of the "current" step
 */
export function predictNext({ id, trace, input, pickIndex, context = '', inputLabel }) {
  const label = inputLabel ?? (Array.isArray(input) ? `[${input.join(', ')}]` : JSON.stringify(input));
  const steps = trace(input);
  const i = pickIndex(steps);
  const cur = steps[i];
  const next = steps[i + 1];
  if (!cur || !next) throw new Error(`predictNext(${id}): no step after index ${i}`);
  const pool = [];
  for (const s of steps) {
    if (s.message !== next.message && s.message !== cur.message && !pool.includes(s.message)) pool.push(s.message);
  }
  // Prefer distractors of the same kind (same code line) so the choice is about reasoning, not wording.
  pool.sort((a, b) => {
    const la = steps.find((s) => s.message === a).line === next.line ? 0 : 1;
    const lb = steps.find((s) => s.message === b).line === next.line ? 0 : 1;
    return la - lb;
  });
  const distractors = pool.slice(0, 3);
  const { options, answer } = shuffleWithAnswer([next.message, ...distractors], 0, hash(id));
  return {
    id,
    type: 'predict-next',
    prompt: `${context}Input: ${label}. The current step is:\n“${cur.message}”\nWhat happens next?`,
    options,
    answer,
    explanation: `The next recorded step is: “${next.message}”. Open the Visualize tab with this input and step through to check.`,
    hint: 'Find this step in your head (or in the visualizer) and ask which line of code runs next.',
  };
}

/**
 * Tracing exercise: the student types the array/list at a chosen point.
 * @param pick (steps) => the step whose `select(step)` is the answer
 */
export function traceState({ id, trace, input, pick, select = (s) => s.state.array, prompt, explanation, hint }) {
  const step = pick(trace(input));
  if (!step) throw new Error(`traceState(${id}): pick returned no step`);
  return {
    id,
    type: 'trace',
    prompt,
    answer: select(step),
    explanation: explanation ?? `Recorded state: [${select(step).join(', ')}] — “${step.message}”`,
    hint: hint ?? 'Work through it on paper one comparison at a time.',
  };
}

/** Grades an answer. Returns { correct, normalized }. */
export function grade(question, response) {
  if (question.type === 'trace') {
    const r = parseIntList(response, { minLength: 0, maxLength: 64, min: -1e9, max: 1e9 });
    if (r.error) return { correct: false, error: r.error };
    const ok = r.value.length === question.answer.length && r.value.every((v, i) => v === question.answer[i]);
    return { correct: ok, normalized: r.value.join(', ') };
  }
  return { correct: Number(response) === question.answer, normalized: String(response) };
}
