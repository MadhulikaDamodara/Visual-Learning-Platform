import { createTrace } from '../engine/trace';

/* Bit manipulation (DSA batch 3f). Numbers are shown with a fixed number of bits. */
export const toBits = (v, width = 8) => Array.from({ length: width }, (_, i) => (v >> (width - 1 - i)) & 1);
const W = 8;
const row = (label, value, marks = {}, width = W) => ({ label, bits: toBits(value, width), value, marks });

/** a AND/OR/XOR b, one bit column at a time (0 ≤ a, b ≤ 255). */
export function traceBitwise(a, b, op) {
  const f = { and: (x, y) => x & y, or: (x, y) => x | y, xor: (x, y) => x ^ y }[op];
  const sym = { and: 'AND', or: 'OR', xor: 'XOR' }[op];
  const t = createTrace({ 'bit operations': 0 });
  let r = 0;
  const st = (k = null, done = false) => ({ width: W, rows: [row('a', a, k === null ? {} : { [k]: 'compare' }), row('b', b, k === null ? {} : { [k]: 'compare' }), { ...row(`a ${sym} b`, r, k === null ? {} : { [k]: 'active' }), bits: toBits(r).map((bit, i) => (done || W - 1 - i <= (k ?? -1) ? bit : '·')), value: done ? r : undefined }] });
  t.step({ line: 'init', message: `${a} = ${toBits(a).join('')}₂ and ${b} = ${toBits(b).join('')}₂. ${sym} works on each bit position separately.`, vars: { a, b }, state: st() });
  for (let k = 0; k < W; k++) {
    const x = (a >> k) & 1; const y = (b >> k) & 1; const z = f(x, y);
    r |= z << k;
    t.count('bit operations');
    t.step({ line: 'column', message: `Bit ${k}: ${x} ${sym} ${y} = ${z}.`, vars: { k, x, y, z }, state: st(k) });
  }
  t.step({ line: 'done', message: `${a} ${sym} ${b} = ${toBits(r).join('')}₂ = ${r}.`, vars: { result: r }, state: st(null, true) });
  return t.steps;
}

/** get / set / clear / toggle bit k of n with a one-bit mask. */
export function traceBitOp(n, k, op) {
  const t = createTrace({ 'bit operations': 0 });
  const mask = 1 << k;
  t.step({ line: 'mask', message: `mask = 1 << ${k} = ${toBits(mask).join('')}₂ = ${mask}: a single 1 at bit ${k}.`, vars: { mask }, state: { width: W, rows: [row('n', n, { [k]: 'compare' }), row('mask', mask, { [k]: 'active' })] } });
  t.count('bit operations');
  let r; let line; let message;
  if (op === 'get') { r = (n & mask) ? 1 : 0; line = 'get'; message = `n & mask = ${n & mask} → bit ${k} of ${n} is ${r}.`; }
  if (op === 'set') { r = n | mask; line = 'set'; message = `n | mask forces bit ${k} to 1: ${n} → ${r}.`; }
  if (op === 'clear') { r = n & ~mask & 255; line = 'clear'; message = `n & ~mask forces bit ${k} to 0 (~mask = ${toBits(~mask & 255).join('')}₂): ${n} → ${r}.`; }
  if (op === 'toggle') { r = n ^ mask; line = 'toggle'; message = `n ^ mask flips bit ${k}: ${n} → ${r}.`; }
  const rows = [row('n', n, { [k]: 'compare' }), row(op === 'clear' ? '~mask' : 'mask', op === 'clear' ? ~mask & 255 : mask, { [k]: 'active' })];
  if (op !== 'get') rows.push(row('result', r, { [k]: 'found' }));
  t.step({ line, message, vars: { result: r }, state: { width: W, rows } });
  t.step({ line: 'done', message: op === 'get' ? `Bit ${k} of ${n} is ${r}.` : `Result: ${r} (only bit ${k} could change).`, vars: { result: r }, state: { width: W, rows } });
  return t.steps;
}

/** XOR of all elements: pairs cancel, the element without a partner remains. */
export function traceXorFold(array) {
  const t = createTrace({ 'XOR operations': 0 });
  let acc = 0;
  t.step({ line: 'init', message: `acc = 0. XOR every element into it: x ^ x = 0 and x ^ 0 = x, so equal pairs cancel out.`, vars: { acc }, state: { width: W, rows: [row('acc', 0)], lists: [{ label: 'array', items: array.map(String) }] } });
  array.forEach((v, i) => {
    const before = acc;
    acc ^= v;
    t.count('XOR operations');
    const changed = Object.fromEntries(Array.from({ length: W }, (_, k) => [k, ((before ^ acc) >> k) & 1 ? 'active' : undefined]).filter(([, m]) => m));
    t.step({ line: 'xor', message: `acc = ${before} ^ ${v} = ${acc}.`, vars: { i, v, before, acc }, state: { width: W, rows: [row('acc before', before), row(`a[${i}]`, v, changed), row('acc', acc, changed)], lists: [{ label: 'array', items: array.map((x, k) => (k === i ? `[${x}]` : String(x))) }] } });
  });
  t.step({ line: 'done', message: `XOR of everything = ${acc}: every value that appears an even number of times cancels, so ${acc} is the one without a partner.`, vars: { result: acc }, state: { width: W, rows: [row('acc', acc)] } });
  return t.steps;
}

/** Shifts on 8-bit values: left (×2 per step, bits fall off the top), logical right, arithmetic right (two's complement). */
export function traceShift(n, k, dir) {
  const t = createTrace({ shifts: 0 });
  const signed = (v) => (v & 128 ? v - 256 : v);
  let v = n & 255;
  const label = dir === 'left' ? '<<' : dir === 'logical' ? '>>> (logical)' : '>> (arithmetic)';
  const show = (x) => (dir === 'arithmetic' ? signed(x) : x);
  t.step({ line: 'init', message: `${dir === 'arithmetic' ? `${signed(v)} in 8-bit two's complement` : v} = ${toBits(v).join('')}₂. Shift ${label} by ${k}.`, vars: { value: show(v) }, state: { width: W, rows: [row('value', v)], note: dir === 'arithmetic' ? `as a signed 8-bit number: ${signed(v)}` : undefined } });
  for (let s = 1; s <= k; s++) {
    const before = v;
    let lost; let filled;
    if (dir === 'left') { lost = (v >> 7) & 1; v = (v << 1) & 255; filled = 0; }
    else if (dir === 'logical') { lost = v & 1; v >>= 1; filled = 0; }
    else { lost = v & 1; filled = (v >> 7) & 1; v = (v >> 1) | (filled << 7); }
    t.count('shifts');
    const message = dir === 'left'
      ? `Shift ${s}: every bit moves one place left; a 0 enters at bit 0${lost ? ' and a 1 falls off the top (overflow!)' : ''}. ${before} → ${v}${lost ? '' : ` = ${before} × 2`}.`
      : dir === 'logical'
        ? `Shift ${s}: every bit moves one place right; a 0 enters at bit 7 and bit 0 (${lost}) is dropped. ${before} → ${v} = ⌊${before} / 2⌋.`
        : `Shift ${s}: every bit moves one place right; the sign bit (${filled}) is copied into bit 7 and bit 0 (${lost}) is dropped. ${signed(before)} → ${signed(v)} = ⌊${signed(before)} / 2⌋.`;
    t.step({ line: 'shift', message, vars: { s, before: show(before), value: show(v), lost, filled }, state: { width: W, rows: [row('before', before), row('after', v, { [dir === 'left' ? 0 : 7]: 'active' })], note: dir === 'arithmetic' ? `signed: ${signed(before)} → ${signed(v)}` : undefined } });
  }
  t.step({ line: 'done', message: `Result: ${show(v)} = ${toBits(v).join('')}₂.`, vars: { value: show(v) }, state: { width: W, rows: [row('result', v)] } });
  return t.steps;
}

/** Enumerate all subsets of up to 5 values with bitmasks 0 … 2ⁿ − 1; report those that sum to target. */
export function traceSubsets(values, target) {
  const n = values.length;
  const t = createTrace({ 'subsets checked': 0 });
  const hits = [];
  t.step({ line: 'init', message: `${n} values → 2^${n} = ${1 << n} subsets. Mask bit i = 1 means "values[i] is in the subset". Look for subsets with sum ${target}.`, vars: { hits: [] }, state: { width: n, rows: [], lists: [{ label: 'values (index: value)', items: values.map((v, i) => `${i}: ${v}`) }] } });
  for (let mask = 0; mask < 1 << n; mask++) {
    const chosen = values.filter((_, i) => mask & (1 << i));
    const sum = chosen.reduce((s, v) => s + v, 0);
    t.count('subsets checked');
    const hit = sum === target;
    if (hit) hits.push(mask);
    const marks = Object.fromEntries(values.map((_, i) => [i, mask & (1 << i) ? (hit ? 'found' : 'active') : undefined]).filter(([, m]) => m));
    t.step({ line: hit ? 'hit' : 'check', message: `mask ${mask} = ${toBits(mask, n).join('')}₂ → {${chosen.join(', ')}}, sum ${sum}${hit ? ` = ${target}: a solution!` : ''}.`, vars: { mask, sum, hits: [...hits] }, state: { width: n, rows: [{ label: `mask ${mask}`, bits: toBits(mask, n), value: mask, marks }], lists: [{ label: 'values (index: value)', items: values.map((v, i) => `${i}: ${v}`) }, { label: 'solutions', items: hits.map((h) => `{${values.filter((_, i) => h & (1 << i)).join(', ')}}`) }] } });
  }
  t.step({ line: 'done', message: hits.length ? `${hits.length} ${hits.length === 1 ? 'subset sums' : 'subsets sum'} to ${target}.` : `No subset sums to ${target}.`, vars: { hits: [...hits], count: hits.length }, state: { width: n, rows: [], lists: [{ label: 'solutions', items: hits.map((h) => `{${values.filter((_, i) => h & (1 << i)).join(', ')}}`) }] } });
  return t.steps;
}
