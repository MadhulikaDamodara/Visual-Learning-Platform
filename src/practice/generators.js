/**
 * Practice questions generated from real traces. Because answers are computed
 * by running the same tracer the visualization uses, they cannot drift from
 * the algorithm.
 *
 * Question shape (shared with hand-written questions):
 * {
 *   id, type: 'mcq' | 'predict-next' | 'predict-output' | 'find-error' | 'trace',
 *   prompt, code?, options?: string[], answer: number | number[],
 *   explanation, hint, check?: () => boolean
 * }
 *  - choice types: `answer` is the index of the correct option
 *  - 'trace': `answer` is a number list the student types (order matters)
 *
 * Randomised practice (Stage 1 audit ED-01): a lesson's `practice(rng)` receives a
 * seeded random generator. Generated questions then use a fresh random input
 * (`randomInput(rng)`) and `prepareSession` shuffles the answer options, so a
 * retake is a new exercise rather than the same one memorised. The same seed always
 * gives the same session, which keeps tests and bug reports reproducible.
 */
import { parseIntList, seededRandom } from '../engine/inputs';
import { parseMarkedCode } from '../engine/codeMarkers';

// ── Seeded randomness ───────────────────────────────────────────────────────

/** mulberry32 (shared with the visualizer's seeded inputs): same seed → same sequence. Returns () => [0, 1). Not for security. */
export const createRng = seededRandom;

export const randomSeed = () => Math.floor(Math.random() * 4294967296) >>> 0;
export const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
export const pickOne = (rng, items) => items[Math.floor(rng() * items.length)];

export function shuffled(rng, items) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const hash = (str) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Reorders options with `rng`, returning the new options and the new index of the answer. */
function reorder(options, answerIndex, rng) {
  const order = shuffled(rng, options.map((_, i) => i));
  return { options: order.map((i) => options[i]), answer: order.indexOf(answerIndex) };
}

const resolve = (value, input) => (typeof value === 'function' ? value(input) : value);
/** For array algorithms, show the array as it is at the current step (earlier steps may have changed it). */
const stateLine = (step, input) => {
  const arr = step.state?.array;
  const original = Array.isArray(input) ? input : input?.array;
  if (!Array.isArray(arr) || !arr.every((v) => typeof v === 'number')) return '';
  return Array.isArray(original) && original.join() === arr.join() ? '' : ` Array at this point: [${arr.join(', ')}].`;
};
const defaultLabel = (input) => (Array.isArray(input) ? `[${input.join(', ')}]` : JSON.stringify(input));

/**
 * Calls `build(input)` with random inputs until it returns a question (up to 40 tries),
 * then falls back to the authored `input`. `meta` records the input used, whether it was
 * random, and the tracer (tests re-run it to check answers and distractors independently).
 */
function generate({ id, input, randomInput, rng, build, trace }) {
  if (rng && randomInput) {
    for (let tries = 0; tries < 40; tries++) {
      const candidate = randomInput(rng);
      const q = build(candidate);
      if (q) return { ...q, meta: { input: candidate, random: true, trace } };
    }
  }
  const q = build(input);
  if (!q) throw new Error(`${id}: the authored input does not produce a valid question`);
  return { ...q, meta: { input, random: false, trace } };
}

// ── Question generators ─────────────────────────────────────────────────────

/**
 * Message "shape": numbers, quoted characters, null and value lists replaced by #, so
 * two messages produced by the same template have the same shape. Used to make sure a
 * wrong option is worded exactly like a real step (tests, and predict mode).
 */
export const messageShape = (m) => m.replace(/-?\d+/g, '#').replace(/'[^']'/g, "'#'").replace(/"[^"]*"/g, '"#"').replace(/\bnull\b/g, '#')
  .replace(/#( → #)+/g, '#').replace(/\[(#(, #)*)?\]/g, '[#]').replace(/s\b/g, '');

/**
 * Options for "what happens after step i?" — shared by practice questions and the
 * visualizer's predict mode (ED-06). Returns { options, answer, fromMisconception } or null.
 * Rules: the current step's text must be unique; the opening/closing narration, the
 * current step and anything that really happens later are never options.
 */
export function predictOptions({ steps, i, input, misconceptions, usePastSteps = true, rng, requireMisconception = false, sameWording = false }) {
  const cur = steps[i];
  const next = steps[i + 1];
  if (i < 1 || !cur || !next) return null;
  if (steps.some((s, k) => k !== i && s.message === cur.message)) return null;
  const banned = new Set([next.message, cur.message, steps[0].message, steps.at(-1).message, ...steps.slice(i + 2).map((s) => s.message)]);
  const shapes = sameWording ? new Set(steps.map((s) => messageShape(s.message))) : null;
  const pool = [];
  const add = (m) => {
    if (!m || banned.has(m) || pool.includes(m) || /undefined|NaN/.test(m)) return;
    if (shapes && !shapes.has(messageShape(m))) return; // only options worded like a real step of this trace
    pool.push(m);
  };
  let fromMisconception = 0;
  for (const m of misconceptions?.({ cur, next, steps, i, input }) ?? []) { const before = pool.length; add(m); fromMisconception += pool.length - before; }
  if (requireMisconception && fromMisconception === 0) return null;
  if (usePastSteps) {
    for (let j = i - 1; j >= 1; j--) if (steps[j].line === next.line) add(steps[j].message);
    for (let j = i - 1; j >= 1; j--) if (steps[j].line !== null) add(steps[j].message);
  }
  if (pool.length < 2) return null;
  return { ...reorder([next.message, ...pool.slice(0, 3)], 0, rng), fromMisconception: Math.min(3, fromMisconception) };
}

/**
 * "What happens next?" — pick a step and offer the true next step's message among
 * plausible wrong ones (ED-02):
 *  1. `misconceptions(ctx)` — what a student with a typical misconception would
 *     expect, written in the tracer's own wording (so wording gives nothing away);
 *  2. earlier steps of the same kind (same code line) with other operands;
 *  3. other earlier steps.
 * Never used as distractors: the opening and closing narration, the current step,
 * and anything that really happens later (that would make the question ambiguous).
 *
 * @param pickIndex (steps, rng) => index of the "current" step (−1 = this input does not fit)
 * @param misconceptions ({ cur, next, steps, i, input }) => string[]
 * @param inputLabel string or (input) => string
 * @param stateLabel optional (currentStep) => string describing the data structure at this point
 * @param usePastSteps false = only misconception options (when earlier steps would differ in an obvious way)
 */
export function predictNext({ id, trace, input, randomInput, rng, pickIndex, context = '', inputLabel, misconceptions, stateLabel, usePastSteps = true }) {
  return generate({
    id, input, randomInput, rng, trace,
    build: (inp) => {
      const steps = trace(inp);
      const i = pickIndex(steps, rng ?? createRng(hash(id)));
      const cur = steps[i];
      const next = steps[i + 1];
      const built = predictOptions({ steps, i, input: inp, misconceptions, usePastSteps, rng: rng ?? createRng(hash(id)) });
      if (!built) return null;
      const { options, answer } = built;
      const label = inputLabel === undefined ? defaultLabel(inp) : resolve(inputLabel, inp);
      return {
        id,
        type: 'predict-next',
        prompt: `${context}Input: ${label}.${stateLabel ? ` ${stateLabel(cur)}` : stateLine(cur, inp)} The current step is:\n“${cur.message}”\nWhat happens next?`,
        options,
        answer,
        explanation: `The next recorded step is: “${next.message}”. Open the Visualize tab with this input and step through to check.`,
        hint: 'Find this step in your head (or in the visualizer) and ask which line of code runs next.',
        hintLine: cur.line, // replaced by the lesson's own note for this line (ED-03), see lessons/index.js
      };
    },
  });
}

/**
 * Tracing exercise: the student types the array/list at a chosen point.
 * `prompt`, `hint` and `explanation` may be functions of the input.
 * @param pick (steps) => the step whose `select(step)` is the answer
 */
export function traceState({ id, trace, input, randomInput, rng, pick, select = (s) => s.state.array, prompt, explanation, hint }) {
  return generate({
    id, input, randomInput, rng, trace,
    build: (inp) => {
      const step = pick(trace(inp));
      if (!step) return null;
      // A trace answer is typed as a list of numbers; an empty list cannot be submitted, so draw another input
      // (DSA execution audit D-A3).
      const answer = select(step);
      if (!Array.isArray(answer) || answer.length === 0) return null;
      return {
        id,
        type: 'trace',
        prompt: resolve(prompt, inp),
        answer,
        explanation: resolve(explanation, inp) ?? `Recorded state: [${answer.join(', ')}] — “${step.message}”`,
        hint: resolve(hint, inp) ?? 'Work through it on paper one comparison at a time.',
      };
    },
  });
}

/**
 * "Fill in the missing line" (Stage 1 audit AU-09, short-term). `entries` come from
 * fillLineBank.json, built by scripts/build_fill_line_bank.py: every wrong option was
 * run in place of the real line and changes what the lesson's program prints (or makes
 * it crash or hang). Returns null if the bank no longer matches the code (a test catches that).
 */
export function fillLine({ id, code, entries, lineNotes = {}, rng }) {
  const lines = parseMarkedCode(code).lines;
  // Only lines that match the bank and occur once (otherwise the code shown elsewhere gives the answer away).
  const usable = (entries ?? []).filter((e) => lines[e.index]?.trimEnd() === e.original && lines.filter((l) => l.trim() === e.original.trim()).length === 1);
  if (!usable.length) return null;
  const r = rng ?? createRng(hash(id));
  const e = pickOne(r, usable);
  const indent = e.original.match(/^\s*/)[0];
  const shown = lines.map((l, k) => (k === e.index ? `${indent}______________   # ← missing line` : l)).join('\n');
  const wrong = shuffled(r, e.wrong).slice(0, 3).map((w) => w.trim());
  const { options, answer } = reorder([e.original.trim(), ...wrong], 0, r);
  const note = lineNotes[e.key];
  return {
    id,
    type: 'fill-line',
    prompt: 'Which line belongs in the gap? (Python)',
    code: shown,
    options,
    answer,
    explanation: `The missing line is “${e.original.trim()}”.${note ? ` ${note}` : ''} Each other option was run in its place and changes what the program prints (or makes it crash or never finish).`,
    hint: note ? `What the missing line has to do: ${note}` : 'Read the lines just above and below the gap.',
    fill: { entry: e }, // (not `meta`: that marks questions generated from random inputs)
  };
}

/** The lesson's note for a code line, turned into a predict-next hint (ED-03). */
export function lineHint(note) {
  return `The current step is this line: ${note} Which line does the program reach next, and with which values?`;
}

// ── Sessions ────────────────────────────────────────────────────────────────

const isNumeric = (s) => /^-?\d+(\.\d+)?$/.test(String(s).trim());

/**
 * Prepares one practice session: answer options are shuffled with `rng`, except
 * "find the error" options (they follow the code's line order) and all-numeric
 * options (shown in ascending order). Question order stays as authored — lessons
 * go from concepts to tracing to debugging on purpose.
 */
export function prepareSession(questions, rng) {
  return questions.map((q) => {
    if (!Array.isArray(q.options) || q.type === 'find-error' || q.fixedOrder) return q;
    if (q.options.every(isNumeric)) {
      const order = q.options.map((_, i) => i).sort((x, y) => Number(q.options[x]) - Number(q.options[y]));
      return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
    }
    return { ...q, ...reorder(q.options, q.answer, rng) };
  });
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
