/**
 * Input parsing and validation for the visualization input panel.
 * Every parser returns either { value } or { error } — never throws — so the UI
 * can show a helpful message instead of crashing on bad input.
 */

const INT = /^-?\d+$/;

/** "5, 1 4,2" → [5,1,4,2] with length and range limits. */
export function parseIntList(raw, { minLength = 1, maxLength = 12, min = -99, max = 99, label = 'List' } = {}) {
  const parts = String(raw ?? '').split(/[\s,]+/).filter(Boolean);
  if (parts.length < minLength) return { error: `${label} needs at least ${minLength} number${minLength === 1 ? '' : 's'}.` };
  if (parts.length > maxLength) return { error: `${label} can have at most ${maxLength} numbers (keeps the animation readable).` };
  const bad = parts.find((p) => !INT.test(p));
  if (bad !== undefined) return { error: `"${bad}" is not a whole number.` };
  const value = parts.map(Number);
  const out = value.find((v) => v < min || v > max);
  if (out !== undefined) return { error: `${out} is out of range — use numbers from ${min} to ${max}.` };
  return { value };
}

/** Single integer with a range. */
export function parseInteger(raw, { min = -99, max = 99, label = 'Value' } = {}) {
  const s = String(raw ?? '').trim();
  if (!INT.test(s)) return { error: `${label} must be a whole number.` };
  const v = Number(s);
  if (v < min || v > max) return { error: `${label} must be between ${min} and ${max}.` };
  return { value: v };
}

/** Free text limited to an allowed character set. */
export function parseText(raw, { maxLength = 20, allowed = /^[\s\S]*$/, allowedLabel = '', label = 'Text', minLength = 1 } = {}) {
  const s = String(raw ?? '');
  if (s.trim().length < minLength) return { error: `${label} cannot be empty.` };
  if (s.length > maxLength) return { error: `${label} can be at most ${maxLength} characters.` };
  if (!allowed.test(s)) return { error: `${label} may only contain ${allowedLabel}.` };
  return { value: s };
}

/**
 * Operation scripts such as "push 5, push 3, pop".
 * @param ops map of op name → number of integer arguments (0 or 1)
 */
export function parseOps(raw, ops, { maxOps = 10, min = -99, max = 99, label = 'Operations' } = {}) {
  const items = String(raw ?? '').split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!items.length) return { error: `${label}: enter at least one operation.` };
  if (items.length > maxOps) return { error: `${label}: at most ${maxOps} operations.` };
  const value = [];
  for (const item of items) {
    const [name, ...args] = item.split(/\s+/);
    const op = name.toLowerCase();
    const known = Object.keys(ops).find((k) => k.toLowerCase() === op);
    if (!known) return { error: `Unknown operation "${name}". Use: ${Object.keys(ops).join(', ')}.` };
    if (args.length !== ops[known]) {
      return { error: `"${known}" takes ${ops[known] === 0 ? 'no value' : 'one value'} (got "${item}").` };
    }
    if (ops[known] === 1) {
      const n = parseInteger(args[0], { min, max, label: `Value in "${item}"` });
      if (n.error) return n;
      value.push({ op: known, arg: n.value });
    } else value.push({ op: known });
  }
  return { value };
}

/** Undirected/directed edge list "0-1, 1-2" over nodes 0..n-1. */
export function parseEdges(raw, { maxNodes = 8, maxEdges = 14 } = {}) {
  const items = String(raw ?? '').split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!items.length) return { error: 'Enter at least one edge, e.g. "0-1".' };
  if (items.length > maxEdges) return { error: `At most ${maxEdges} edges.` };
  const edges = [];
  const seen = new Set();
  for (const item of items) {
    const m = item.match(/^(\d+)\s*-\s*(\d+)$/);
    if (!m) return { error: `"${item}" is not an edge. Write edges like "0-1".` };
    const u = Number(m[1]);
    const v = Number(m[2]);
    if (u >= maxNodes || v >= maxNodes) return { error: `Nodes must be numbered 0 to ${maxNodes - 1}.` };
    if (u === v) return { error: `Self-loop "${item}" is not allowed here.` };
    const key = u < v ? `${u}-${v}` : `${v}-${u}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push([u, v]);
  }
  return { value: edges };
}

export const formatList = (arr) => arr.join(', ');
export const formatOps = (ops) => ops.map((o) => (o.arg === undefined ? o.op : `${o.op} ${o.arg}`)).join(', ');
export const formatEdges = (edges) => edges.map(([u, v]) => `${u}-${v}`).join(', ');

/** Deterministic-or-not random helpers (Math.random by default; tests may pass a seeded rng). */
export function randomInts(n, lo, hi, rng = Math.random) {
  return Array.from({ length: n }, () => lo + Math.floor(rng() * (hi - lo + 1)));
}

export function randomDistinct(n, lo, hi, rng = Math.random) {
  const pool = [];
  for (let v = lo; v <= hi; v++) pool.push(v);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

/** Small seeded PRNG (mulberry32) for reproducible tests and practice questions. */
export function seededRandom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
