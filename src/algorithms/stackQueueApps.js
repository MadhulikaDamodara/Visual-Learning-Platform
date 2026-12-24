import { createTrace } from '../engine/trace';

/* Circular linked list, stack and deque applications (DSA batch 3h). */

/** Josephus elimination on a circular singly linked list of people 0 … n−1: every k-th is removed. */
export function traceJosephus(n, k) {
  const next = Array.from({ length: n }, (_, i) => (i + 1) % n);
  const alive = Array(n).fill(true);
  const order = [];
  const t = createTrace({ 'pointer moves': 0 });
  const st = (marks = {}) => ({
    n, directed: true,
    edges: Array.from({ length: n }, (_, i) => i).filter((i) => alive[i] && (order.length < n - 1 || next[i] !== i)).map((i) => [i, next[i]]).filter(([u, v]) => u !== v),
    marks: { ...Object.fromEntries(order.map((p) => [p, 'eliminated'])), ...marks },
    sub: Object.fromEntries(order.map((p, r) => [p, `out #${r + 1}`])),
    lists: [{ label: 'removal order', items: order.map(String) }],
  });
  t.step({ line: 'init', message: `${n} people in a circle, linked 0 → 1 → … → ${n - 1} → 0 (the last node points back to the first). Count ${k} and remove that person, again and again.`, vars: {}, state: st() });
  let prev = n - 1;   // the node before the one where counting starts
  while (order.length < n - 1) {
    for (let s = 1; s < k; s++) { prev = next[prev]; t.count('pointer moves'); }
    const victim = next[prev];
    next[prev] = next[victim];
    alive[victim] = false;
    order.push(victim);
    t.count('pointer moves');
    t.step({ line: 'eliminate', message: `Count ${k}: person ${victim} is removed — the link ${prev} → ${next[prev]} now skips it. Counting continues at ${next[prev]}.`, vars: { victim, from: prev, resume: next[prev], order: [...order] }, state: st({ [victim]: 'compare', [prev]: 'active' }) });
  }
  const survivor = alive.indexOf(true);
  t.step({ line: 'done', message: `Only person ${survivor} is left: ${survivor} → ${survivor} points to itself. Survivor ${survivor}.`, vars: { survivor, order: [...order] }, state: st({ [survivor]: 'found' }) });
  return t.steps;
}

/** Next greater element for every index, with a monotonic (decreasing) stack of indices. */
export function traceNextGreater(a) {
  const n = a.length;
  const res = Array(n).fill(null);
  const stack = [];
  const t = createTrace({ pushes: 0, pops: 0 });
  const st = (marks = {}, pointers = {}) => ({ array: [...a], display: 'bars', marks: { ...Object.fromEntries(stack.map((i) => [i, 'key'])), ...marks }, pointers, rows: [{ label: 'next greater', values: res.map((v) => (v === null ? '' : v)) }, { label: 'stack (indices)', values: [...stack] }] });
  t.step({ line: 'init', message: `Scan left to right. The stack holds indices still waiting for a greater element; their values decrease from bottom to top.`, vars: {}, state: st() });
  for (let i = 0; i < n; i++) {
    while (stack.length && a[stack.at(-1)] < a[i]) {
      const j = stack.pop();
      res[j] = a[i];
      t.count('pops');
      t.step({ line: 'resolve', message: `a[${i}] = ${a[i]} > a[${j}] = ${a[j]}: the next greater element of index ${j} is ${a[i]}. Pop ${j}.`, vars: { i, j, value: a[i] }, state: st({ [j]: 'found', [i]: 'active' }, { i }) });
    }
    stack.push(i);
    t.count('pushes');
    t.step({ line: 'push', message: stack.length > 1 ? `a[${i}] = ${a[i]} is not greater than a[${stack.at(-2)}] = ${a[stack.at(-2)]} (top): push ${i} — it waits too.` : `Stack empty: push ${i} (a[${i}] = ${a[i]}) — it waits for something greater.`, vars: { i }, state: st({ [i]: 'active' }, { i }) });
  }
  for (const j of stack) res[j] = -1;
  t.step({ line: 'done', message: `Indices left on the stack (${stack.join(', ') || 'none'}) never meet a greater element: −1. Result [${res.join(', ')}].`, vars: { result: [...res] }, state: st() });
  return t.steps;
}

/** Infix → postfix with the shunting-yard algorithm; then evaluates the postfix if every operand is a digit. */
export const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 };
export function traceInfixToPostfix(expr) {
  const tokens = [...expr.replace(/\s+/g, '')];
  const out = [];
  const ops = [];
  const t = createTrace({ 'stack operations': 0 });
  const st = (i = null, marks = {}) => ({ chars: tokens, label: 'infix', marks: i === null ? marks : { [i]: 'active', ...marks }, pointers: i === null ? {} : { i }, arrays: [{ label: 'operator stack (bottom → top)', values: [...ops] }, { label: 'postfix output', values: [...out] }] });
  t.step({ line: 'init', message: `Read "${tokens.join('')}" left to right. Operands go straight to the output; operators wait on a stack until an operator of lower precedence (or a closing parenthesis) arrives.`, vars: {}, state: st() });
  tokens.forEach((c, i) => {
    if (/[A-Za-z0-9]/.test(c)) {
      out.push(c);
      t.step({ line: 'operand', message: `'${c}' is an operand: append it to the output.`, vars: { c }, state: st(i) });
    } else if (c === '(') {
      ops.push(c); t.count('stack operations');
      t.step({ line: 'open', message: `'(' : push it — it shields the operators below it.`, vars: { c }, state: st(i) });
    } else if (c === ')') {
      while (ops.length && ops.at(-1) !== '(') { out.push(ops.pop()); t.count('stack operations'); }
      ops.pop(); t.count('stack operations');
      t.step({ line: 'close', message: `')' : pop operators to the output until '(' and discard the pair.`, vars: { c }, state: st(i) });
    } else {
      const popped = [];
      while (ops.length && ops.at(-1) !== '(' && (PREC[ops.at(-1)] > PREC[c] || (PREC[ops.at(-1)] === PREC[c] && c !== '^'))) { popped.push(ops.at(-1)); out.push(ops.pop()); t.count('stack operations'); }
      ops.push(c); t.count('stack operations');
      t.step({ line: 'operator', message: popped.length ? `'${c}' : first pop ${popped.map((o) => `'${o}'`).join(', ')} (${c === '^' ? 'higher precedence' : 'higher or equal precedence, left-associative'}) to the output, then push '${c}'.` : `'${c}' : nothing on the stack binds tighter${c === '^' && ops.at(-2) === '^' ? ' (^ is right-associative)' : ''}, push it.`, vars: { c, popped }, state: st(i) });
    }
  });
  const rest = [...ops].reverse().filter((o) => o !== '(');
  while (ops.length) { const o = ops.pop(); if (o !== '(') out.push(o); t.count('stack operations'); }
  t.step({ line: 'flush', message: `End of input: pop the remaining operators${rest.length ? ` (${rest.map((o) => `'${o}'`).join(', ')})` : ''}. Postfix: ${out.join(' ')}.`, vars: { postfix: out.join('') }, state: st() });
  if (out.every((c) => /[0-9]/.test(c) || PREC[c])) {
    const vals = [];
    const est = (k) => ({ chars: [...out], label: 'postfix', marks: k === null ? {} : { [k]: 'active' }, pointers: k === null ? {} : { i: k }, arrays: [{ label: 'value stack', values: vals.map((v) => +v.toFixed(4)) }] });
    out.forEach((c, k) => {
      if (/[0-9]/.test(c)) { vals.push(Number(c)); t.step({ line: 'eval-push', message: `Postfix: '${c}' is a number — push it.`, vars: { c }, state: est(k) }); return; }
      const b = vals.pop(); const a = vals.pop();
      const r = c === '+' ? a + b : c === '-' ? a - b : c === '*' ? a * b : c === '/' ? a / b : a ** b;
      vals.push(r);
      t.step({ line: 'eval-apply', message: `Postfix: '${c}' pops ${b} and then ${a}, pushes ${+a.toFixed(4)} ${c} ${+b.toFixed(4)} = ${+r.toFixed(4)}.`, vars: { c, a, b, r }, state: est(k) });
    });
    t.step({ line: 'done', message: `Postfix ${out.join(' ')} evaluates to ${+vals[0].toFixed(4)}.`, vars: { postfix: out.join(''), value: vals[0] }, state: est(null) });
  } else {
    t.step({ line: 'done', message: `Postfix: ${out.join(' ')} (letters cannot be evaluated).`, vars: { postfix: out.join(''), value: null }, state: st() });
  }
  return t.steps;
}

/** Sliding-window maximum with a deque of indices whose values decrease from front to back. */
export function traceSlidingMax(a, k) {
  const dq = [];
  const res = [];
  const t = createTrace({ 'deque operations': 0 });
  const st = (i, marks = {}) => ({ array: [...a], display: 'bars', range: i === null ? null : [Math.max(0, i - k + 1), i], marks: { ...Object.fromEntries(dq.map((j) => [j, 'key'])), ...marks }, pointers: i === null ? {} : { i }, rows: [{ label: 'deque (front → back)', values: [...dq] }, { label: 'window max', values: res.map(String) }] });
  t.step({ line: 'init', message: `Window size ${k}. The deque holds indices whose values decrease from front to back; the front is always the current maximum.`, vars: {}, state: st(null) });
  for (let i = 0; i < a.length; i++) {
    while (dq.length && a[dq.at(-1)] <= a[i]) {
      const j = dq.pop(); t.count('deque operations');
      t.step({ line: 'pop-back', message: `a[${i}] = ${a[i]} ≥ a[${j}] = ${a[j]}: index ${j} can never be a maximum again — remove it from the back.`, vars: { i, j }, state: st(i, { [j]: 'eliminated', [i]: 'active' }) });
    }
    dq.push(i); t.count('deque operations');
    t.step({ line: 'push-back', message: `Add index ${i} (a[${i}] = ${a[i]}) at the back.`, vars: { i }, state: st(i, { [i]: 'active' }) });
    if (dq[0] <= i - k) {
      const j = dq.shift(); t.count('deque operations');
      t.step({ line: 'pop-front', message: `Index ${j} has left the window [${i - k + 1}..${i}]: remove it from the front.`, vars: { i, j }, state: st(i, { [j]: 'eliminated' }) });
    }
    if (i >= k - 1) {
      res.push(a[dq[0]]);
      t.step({ line: 'record', message: `Window [${i - k + 1}..${i}]: the maximum is at the front, a[${dq[0]}] = ${a[dq[0]]}.`, vars: { i, max: a[dq[0]], maxima: [...res] }, state: st(i, { [dq[0]]: 'found' }) });
    }
  }
  t.step({ line: 'done', message: `Window maxima: [${res.join(', ')}] — every index entered and left the deque at most once.`, vars: { maxima: [...res] }, state: st(null) });
  return t.steps;
}
