import { createTrace } from '../engine/trace';

const fmt = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(2).replace(/0+$/, '').replace(/\.$/, ''));

/** Fractional knapsack: take items by value/weight ratio, the last one possibly in part (DSA batch 3d). */
export function traceFractionalKnapsack(items, capacity) {
  const t = createTrace({ 'items considered': 0 });
  const order = items.map(([value, weight], i) => ({ i, value, weight, ratio: value / weight })).sort((a, b) => b.ratio - a.ratio || a.i - b.i);
  let room = capacity;
  let total = 0;
  const taken = Array(items.length).fill(0);
  const st = (active = null) => ({
    array: order.map((o) => o.weight), display: 'cells',
    marks: Object.fromEntries(order.map((o, k) => [k, o.i === active ? 'active' : taken[o.i] === 1 ? 'found' : taken[o.i] > 0 ? 'compare' : undefined]).filter(([, m]) => m)),
    rows: [
      { label: 'item', values: order.map((o) => o.i) },
      { label: 'value', values: order.map((o) => o.value) },
      { label: 'value/weight', values: order.map((o) => fmt(o.ratio)) },
      { label: 'taken %', values: order.map((o) => fmt(taken[o.i] * 100)) },
    ],
    note: `weights in ratio order · capacity ${capacity}, room left ${fmt(room)} · value so far ${fmt(total)}`,
  });
  t.step({ line: 'sort', message: `Sort by value per unit of weight: ${order.map((o) => `item ${o.i} (${fmt(o.ratio)})`).join(', ')}.`, vars: {}, state: st() });
  for (const o of order) {
    if (room <= 0) break;
    t.count('items considered');
    if (o.weight <= room) {
      room -= o.weight; total += o.value; taken[o.i] = 1;
      t.step({ line: 'whole', message: `Item ${o.i} (value ${o.value}, weight ${o.weight}) fits completely: take all of it. Value ${fmt(total)}, room left ${fmt(room)}.`, vars: { i: o.i, total, room }, state: st(o.i) });
    } else {
      const frac = room / o.weight;
      total += o.value * frac; taken[o.i] = frac;
      t.step({ line: 'part', message: `Item ${o.i} (value ${o.value}, weight ${o.weight}) does not fit: take ${fmt(room)}/${o.weight} of it, worth ${fmt(o.value * frac)}. The knapsack is full. Value ${fmt(total)}.`, vars: { i: o.i, total, room: 0, fraction: frac }, state: st(o.i) });
      room = 0;
    }
  }
  t.step({ line: 'done', message: `Maximum value ${fmt(total)}${room > 0 ? ` (everything fits, ${fmt(room)} room unused)` : ''}.`, vars: { total, taken: [...taken] }, state: st() });
  return t.steps;
}

/**
 * Huffman coding (DSA batch 3d). Repeatedly merge the two lightest trees; the first one popped
 * becomes the left child (bit 0). Ties: lighter first, then the tree created earlier.
 */
export function traceHuffman(text) {
  const freq = {};
  for (const ch of text) freq[ch] = (freq[ch] ?? 0) + 1;
  const t = createTrace({ merges: 0 });
  let nextId = 0;
  const leaf = (ch) => ({ id: nextId++, val: `${ch === ' ' ? '␣' : ch}:${freq[ch]}`, weight: freq[ch], ch, left: null, right: null });
  let queue = Object.keys(freq).sort().map(leaf);
  const order = (a, b) => a.weight - b.weight || a.id - b.id;
  queue.sort(order);
  let costSoFar = 0;
  const st = (root, marks = {}, codes = null) => ({ root, marks, label: 'Huffman tree', lists: [{ label: 'Priority queue (lightest first)', items: queue.map((x) => x.val) }, ...(codes ? [{ label: 'Codes', items: Object.entries(codes).map(([c, code]) => `${c === ' ' ? '␣' : c}=${code}`) }] : [])] });
  t.step({ line: 'count', message: `Count the characters: ${queue.map((x) => x.val).join(', ')}. Each starts as a one-node tree in a min-priority queue.`, vars: {}, state: st(null) });
  if (queue.length === 1) {
    const only = queue[0];
    const codes = { [only.ch]: '0' };
    t.step({ line: 'done', message: `Only one distinct character: give it the code 0. ${text.length} bits in total.`, vars: { bits: text.length, codes }, state: st(only, {}, codes) });
    return t.steps;
  }
  while (queue.length > 1) {
    const a = queue.shift();
    const b = queue.shift();
    const merged = { id: nextId++, val: String(a.weight + b.weight), weight: a.weight + b.weight, left: a, right: b };
    t.count('merges');
    costSoFar += merged.weight;
    queue.push(merged);
    queue.sort(order);
    t.step({ line: 'merge', message: `Take the two lightest: ${a.val.includes(':') ? a.val : `tree ${a.val}`} and ${b.val.includes(':') ? b.val : `tree ${b.val}`}. Join them under a new node of weight ${a.weight} + ${b.weight} = ${merged.weight} (left = 0, right = 1).`, vars: { a: a.weight, b: b.weight, merged: merged.weight, cost: costSoFar }, state: st(merged, { [merged.id]: 'active', [a.id]: 'compare', [b.id]: 'compare' }) });
  }
  const root = queue[0];
  const codes = {};
  const walk = (node, code) => { if (!node.left) { codes[node.ch] = code; return; } walk(node.left, code + '0'); walk(node.right, code + '1'); };
  walk(root, '');
  const bits = [...text].reduce((s, ch) => s + codes[ch].length, 0);
  t.step({ line: 'done', message: `Read each code from the root (left 0, right 1). "${text}" needs ${bits} bits instead of ${8 * text.length} with 8-bit characters.`, vars: { bits, codes, cost: costSoFar }, state: st(root, {}, codes) });
  return t.steps;
}
