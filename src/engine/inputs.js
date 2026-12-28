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

/** Weighted undirected edges "0-1:4, 1-2:7" (DSA batch 1: Dijkstra). Weights 1..maxWeight. */
export function parseWeightedEdges(raw, { maxNodes = 8, maxEdges = 14, maxWeight = 99 } = {}) {
  const items = String(raw ?? '').split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!items.length) return { error: 'Enter at least one edge, e.g. "0-1:4".' };
  if (items.length > maxEdges) return { error: `At most ${maxEdges} edges.` };
  const edges = [];
  const seen = new Set();
  for (const item of items) {
    const m = item.match(/^(\d+)\s*-\s*(\d+)\s*:\s*(\d+)$/);
    if (!m) return { error: `"${item}" is not a weighted edge. Write edges like "0-1:4" (from-to:weight).` };
    const [u, v, w] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (u >= maxNodes || v >= maxNodes) return { error: `Nodes must be numbered 0 to ${maxNodes - 1}.` };
    if (u === v) return { error: `Self-loop "${item}" is not allowed here.` };
    if (w < 1 || w > maxWeight) return { error: `Weights must be between 1 and ${maxWeight} (Dijkstra needs non-negative weights).` };
    const key = u < v ? `${u}-${v}` : `${v}-${u}`;
    if (seen.has(key)) return { error: `Edge ${key} is listed twice.` };
    seen.add(key);
    edges.push([u, v, w]);
  }
  return { value: edges };
}

/** Directed edges "0>1, 1>2" (DSA batch 1: topological sort). */
export function parseDirectedEdges(raw, { maxNodes = 8, maxEdges = 14 } = {}) {
  const items = String(raw ?? '').split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!items.length) return { error: 'Enter at least one edge, e.g. "0>1".' };
  if (items.length > maxEdges) return { error: `At most ${maxEdges} edges.` };
  const edges = [];
  const seen = new Set();
  for (const item of items) {
    const m = item.match(/^(\d+)\s*>\s*(\d+)$/);
    if (!m) return { error: `"${item}" is not a directed edge. Write edges like "0>1" (from 0 to 1).` };
    const [u, v] = [Number(m[1]), Number(m[2])];
    if (u >= maxNodes || v >= maxNodes) return { error: `Nodes must be numbered 0 to ${maxNodes - 1}.` };
    if (u === v) return { error: `Self-loop "${item}" is not allowed here.` };
    if (seen.has(`${u}>${v}`)) continue;
    seen.add(`${u}>${v}`);
    edges.push([u, v]);
  }
  return { value: edges };
}

/** Half-open intervals "1-4, 3-5" (start < end), DSA batch 1: activity selection. */
export function parseIntervals(raw, { maxItems = 8, maxTime = 24 } = {}) {
  const items = String(raw ?? '').split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!items.length) return { error: 'Enter at least one activity, e.g. "1-4".' };
  if (items.length > maxItems) return { error: `At most ${maxItems} activities.` };
  const out = [];
  for (const item of items) {
    const m = item.match(/^(\d+)\s*-\s*(\d+)$/);
    if (!m) return { error: `"${item}" is not an activity. Write start-finish, like "1-4".` };
    const [s, e] = [Number(m[1]), Number(m[2])];
    if (e > maxTime) return { error: `Times must be between 0 and ${maxTime}.` };
    if (s >= e) return { error: `"${item}": an activity must finish after it starts.` };
    out.push([s, e]);
  }
  return { value: out };
}
/** Signed integer pairs "1:2, -3:4" (points x:y, lines slope:intercept, …) — DSA advanced phase. */
export function parsePairs(raw, { minLength = 1, maxLength = 10, min = -99, max = 99, label = 'Pairs', distinct = false } = {}) {
  const parts = String(raw ?? '').split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < minLength) return { error: `${label}: give at least ${minLength} pair${minLength === 1 ? '' : 's'} like 3:-2.` };
  if (parts.length > maxLength) return { error: `${label}: at most ${maxLength} pairs.` };
  const out = [];
  for (const p of parts) {
    const m = p.match(/^\(?\s*(-?\d+)\s*[:]\s*(-?\d+)\s*\)?$/);
    if (!m) return { error: `"${p}" is not a pair. Write two integers separated by a colon, e.g. 3:-2.` };
    const a = Number(m[1]); const b = Number(m[2]);
    if (a < min || a > max || b < min || b > max) return { error: `Numbers must be between ${min} and ${max}.` };
    out.push([a, b]);
  }
  if (distinct && new Set(out.map(([a, b]) => `${a}:${b}`)).size !== out.length) return { error: `${label}: every pair must be different.` };
  return { value: out };
}
export const formatPairs = (pairs) => pairs.map(([a, b]) => `${a}:${b}`).join(', ');

/** Knapsack items "60:10, 100:20" = value:weight (DSA batch 3d). */
export function parseItems(raw, { maxItems = 6, maxValue = 999, maxWeight = 99 } = {}) {
  const parts = String(raw ?? '').split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Enter at least one item, e.g. "60:10" (value:weight).' };
  if (parts.length > maxItems) return { error: `At most ${maxItems} items.` };
  const items = [];
  for (const p of parts) {
    const m = p.match(/^(\d+)\s*:\s*(\d+)$/);
    if (!m) return { error: `"${p}" is not an item. Write value:weight, e.g. 60:10.` };
    const [v, w] = [Number(m[1]), Number(m[2])];
    if (v < 1 || v > maxValue) return { error: `Values must be between 1 and ${maxValue}.` };
    if (w < 1 || w > maxWeight) return { error: `Weights must be between 1 and ${maxWeight}.` };
    items.push([v, w]);
  }
  return { value: items };
}
export const formatItems = (items) => items.map(([v, w]) => `${v}:${w}`).join(', ');

/** Level-order binary tree "1, 2, 3, null, 5" (DSA batch 3c). null or - means "no node here". */
export function parseLevelOrder(raw, { maxLength = 15, min = -99, max = 99 } = {}) {
  const items = String(raw ?? '').split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
  if (items.length > maxLength) return { error: `At most ${maxLength} positions.` };
  const values = [];
  for (const item of items) {
    if (/^(null|-)$/i.test(item)) { values.push(null); continue; }
    if (!/^-?\d+$/.test(item)) return { error: `"${item}" is not a number or null.` };
    const v = Number(item);
    if (v < min || v > max) return { error: `${v} is out of range — use numbers from ${min} to ${max}.` };
    values.push(v);
  }
  if (values.length && values[0] === null) return { error: 'The root (first value) cannot be null.' };
  return { value: values };
}
export const formatLevelOrder = (values) => values.map((v) => (v === null ? 'null' : v)).join(', ');

/** Directed weighted edges "0>1:4, 1>2:-3" (DSA batch 3: Bellman–Ford). Negative weights allowed. */
export function parseDirectedWeightedEdges(raw, { maxNodes = 8, maxEdges = 14, minWeight = -99, maxWeight = 99 } = {}) {
  const items = String(raw ?? '').split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!items.length) return { error: 'Enter at least one edge, e.g. "0>1:4".' };
  if (items.length > maxEdges) return { error: `At most ${maxEdges} edges.` };
  const edges = [];
  const seen = new Set();
  for (const item of items) {
    const m = item.match(/^(\d+)\s*>\s*(\d+)\s*:\s*(-?\d+)$/);
    if (!m) return { error: `"${item}" is not a directed weighted edge. Write edges like "0>1:4" or "2>3:-1" (from>to:weight).` };
    const [u, v, w] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (u >= maxNodes || v >= maxNodes) return { error: `Nodes must be numbered 0 to ${maxNodes - 1}.` };
    if (u === v) return { error: `Self-loop "${item}" is not allowed here.` };
    if (w < minWeight || w > maxWeight) return { error: `Weights must be between ${minWeight} and ${maxWeight}.` };
    if (seen.has(`${u}>${v}`)) return { error: `Edge ${u}>${v} is listed twice.` };
    seen.add(`${u}>${v}`);
    edges.push([u, v, w]);
  }
  return { value: edges };
}
export const formatDirectedWeightedEdges = (edges) => edges.map(([u, v, w]) => `${u}>${v}:${w}`).join(', ');

export const formatIntervals = (list) => list.map(([s, e]) => `${s}-${e}`).join(', ');

export const formatWeightedEdges = (edges) => edges.map(([u, v, w]) => `${u}-${v}:${w}`).join(', ');
export const formatDirectedEdges = (edges) => edges.map(([u, v]) => `${u}>${v}`).join(', ');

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
