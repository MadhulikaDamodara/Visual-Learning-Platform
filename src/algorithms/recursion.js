import { createTrace } from '../engine/trace';

/*
 * Call stack state: { frames: [{ label, k, status, result? }], depthLimit, note, result }
 *   status: 'active' (running), 'waiting' (paused at the recursive call), 'returning'
 */

/** Depth at which the "missing base case" demo reports a stack overflow (Python's default is 1000). */
export const DEMO_DEPTH_LIMIT = 9;

export function traceFactorial(n, version = 'correct') {
  const frames = [];
  const t = createTrace({ calls: 0 });
  let maxDepth = 0;
  const st = (note, result = null) => ({ frames: frames.map((f) => ({ ...f })), depthLimit: DEMO_DEPTH_LIMIT, note, result, maxDepth });
  t.step({ line: null, message: `Call factorial(${n}). Every call gets its own frame on the call stack holding its own k.`, vars: { n }, state: st() });

  let overflow = false;
  const rec = (k) => {
    if (frames.length >= DEMO_DEPTH_LIMIT) {
      overflow = true;
      t.step({ line: 'recurse', message: `The stack has reached its limit (${DEMO_DEPTH_LIMIT} frames in this demo; about 1000 in Python) → STACK OVERFLOW (RecursionError). Without a base case the calls never stop.`, vars: { k, depth: frames.length }, state: st('Stack overflow!') });
      return null;
    }
    t.count('calls');
    frames.forEach((f) => { f.status = 'waiting'; });
    frames.push({ label: `factorial(${k})`, k, status: 'active' });
    maxDepth = Math.max(maxDepth, frames.length);
    t.step({ line: 'call', message: `Call factorial(${k}): push a new frame with k = ${k}. Stack depth = ${frames.length}.`, vars: { k, depth: frames.length }, state: st() });
    let result;
    if (version === 'correct' && k <= 1) {
      result = 1;
      t.step({ line: 'base', message: `factorial(${k}): k ≤ 1, so this is the base case — return 1 without another call.`, vars: { k, depth: frames.length }, state: st() });
    } else {
      t.step({ line: 'recurse', message: `factorial(${k}) is not a base case: it needs factorial(${k - 1}) first, so this frame waits.`, vars: { k, depth: frames.length }, state: st() });
      const sub = rec(k - 1);
      if (overflow) return null;
      result = k * sub;
      frames.at(-1).status = 'returning';
      frames.at(-1).result = result;
      t.step({ line: 'return', message: `Back in factorial(${k}): it returns ${k} × ${sub} = ${result}.`, vars: { k, sub, result, depth: frames.length }, state: st() });
    }
    frames.pop();
    if (frames.length) frames.at(-1).status = 'active';
    t.step({ line: 'return', message: frames.length ? `Pop the frame of factorial(${k}); control returns to factorial(${frames.at(-1).k}) with the value ${result}.` : `Pop the last frame: factorial(${k}) = ${result} is the final answer.`, vars: { k, result, depth: frames.length }, state: st(null, frames.length ? null : result) });
    return result;
  };
  const result = rec(n);
  t.step({ line: null, message: overflow ? `factorial(${n}) never returned: every call made another call. A base case is what makes recursion stop.` : `factorial(${n}) = ${result}. ${t.counters.calls} calls; the stack was at most ${maxDepth} frames deep — O(n) time and O(n) stack space.`, vars: { n, result: overflow ? null : result }, state: st(overflow ? 'Stack overflow!' : null, overflow ? null : result) });
  return t.steps;
}

/*
 * Backtracking: subsets of positive numbers that add up to a target (subset sum).
 * State: { array, decisions: ('in' | 'out' | null)[], index, sum, target, solutions: number[][], note }
 */
export function traceSubsetSum(array, target) {
  const n = array.length;
  const decisions = Array(n).fill(null);
  const solutions = [];
  const t = createTrace({ calls: 0, pruned: 0 });
  const path = () => array.filter((_, i) => decisions[i] === 'in');
  const st = (index, sum, note) => ({ array, decisions: [...decisions], index, sum, target, solutions: solutions.map((s) => [...s]), note });
  t.step({ line: null, message: `Find every subset of [${array.join(', ')}] with sum ${target}. For each element: try including it, then try excluding it, and back up (backtrack) when a branch cannot work.`, vars: { target }, state: st(0, 0) });

  const rec = (i, sum) => {
    t.count('calls');
    if (sum === target) {
      solutions.push(path());
      t.step({ line: 'found', message: `sum = ${target}: record [${path().join(', ')}] as a solution, then backtrack (adding more positive numbers would overshoot).`, vars: { i, sum, target }, state: st(i, sum) });
      return;
    }
    if (sum > target) {
      t.count('pruned');
      t.step({ line: 'prune', message: `sum = ${sum} > ${target}: this branch can never work (all numbers are positive) — prune it and backtrack.`, vars: { i, sum, target }, state: st(i, sum) });
      return;
    }
    if (i === n) {
      t.step({ line: 'dead-end', message: `No elements left and sum = ${sum} ≠ ${target}: dead end — backtrack.`, vars: { i, sum, target }, state: st(i, sum) });
      return;
    }
    decisions[i] = 'in';
    t.step({ line: 'choose', message: `Include a[${i}] = ${array[i]}: path [${path().join(', ')}], sum = ${sum + array[i]}.`, vars: { i, sum: sum + array[i], target }, state: st(i, sum + array[i]) });
    rec(i + 1, sum + array[i]);
    decisions[i] = 'out';
    t.step({ line: 'skip', message: `Undo the choice: exclude a[${i}] = ${array[i]} instead. Path [${path().join(', ')}], sum = ${sum}.`, vars: { i, sum, target }, state: st(i, sum) });
    rec(i + 1, sum);
    decisions[i] = null;
  };
  rec(0, 0);
  t.step({ line: null, message: solutions.length ? `Done: ${solutions.length} subset${solutions.length > 1 ? 's' : ''} sum to ${target}: ${solutions.map((s) => `[${s.join(', ')}]`).join(', ')}. ${t.counters.calls} calls instead of the 2^${n + 1} − 1 = ${2 ** (n + 1) - 1} of a full search tree, because ${t.counters.pruned} branch${t.counters.pruned === 1 ? ' was' : 'es were'} pruned.` : `Done: no subset sums to ${target}. ${t.counters.calls} calls (a full search tree has 2^${n + 1} − 1 = ${2 ** (n + 1) - 1}).`, vars: { target }, state: st(n, 0) });
  return t.steps;
}
