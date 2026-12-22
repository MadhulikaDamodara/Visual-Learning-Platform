import { createTrace } from '../engine/trace';

/*
 * Hash-table tracers. Keys are non-negative integers and h(k) = k mod m, so every
 * step can be checked by hand.
 *
 * Chaining state: { kind: 'chaining', buckets: number[][], m, size, bucket, marks: { "b,i": mark }, note }
 * Probing state:  { kind: 'probing', slots: (number | null | 'DEL')[], m, size, slot, marks: { i: mark }, note }
 */

export const hashOf = (k, m) => ((k % m) + m) % m;
const alpha = (size, m) => `${size}/${m} ≈ ${(size / m).toFixed(2)}`;

// ── Separate chaining ───────────────────────────────────────────────────────
export function traceChaining(m, ops) {
  const buckets = Array.from({ length: m }, () => []);
  let size = 0;
  const t = createTrace({ comparisons: 0 });
  const st = (bucket = null, marks = {}, note) => ({ kind: 'chaining', buckets, m, size, bucket, marks, note });
  t.step({ line: null, message: `Create ${m} empty buckets. h(k) = k mod ${m} decides the bucket; each bucket is a chain (list) of keys.`, vars: { m, size }, state: st() });

  for (const { op, arg: k } of ops) {
    const b = hashOf(k, m);
    t.step({ line: 'hash', message: `${op} ${k}: h(${k}) = ${k} mod ${m} = ${b} → bucket ${b}.`, vars: { op: `${op} ${k}`, k, bucket: b }, state: st(b) });
    const chain = buckets[b];
    let at = -1;
    for (let i = 0; i < chain.length; i++) {
      t.count('comparisons');
      const hit = chain[i] === k;
      t.step({ line: 'compare', message: `Bucket ${b}, position ${i}: ${chain[i]} ${hit ? `= ${k} — found it.` : `≠ ${k}, follow the chain.`}`, vars: { op: `${op} ${k}`, k, bucket: b, i }, state: st(b, { [`${b},${i}`]: hit ? 'found' : 'compare' }) });
      if (hit) { at = i; break; }
    }
    if (op === 'insert') {
      if (at >= 0) {
        t.step({ line: 'insert', message: `${k} is already in bucket ${b} — keys are unique, so nothing changes.`, vars: { op: `insert ${k}`, k, bucket: b }, state: st(b, { [`${b},${at}`]: 'found' }) });
      } else {
        chain.push(k);
        size++;
        t.step({ line: 'insert', message: `${k} is not in bucket ${b}: append it to the chain → [${chain.join(', ')}]. Load factor α = n/m = ${alpha(size, m)}.`, vars: { op: `insert ${k}`, k, bucket: b, size }, state: st(b, { [`${b},${chain.length - 1}`]: 'found' }) });
      }
    } else if (op === 'search') {
      t.step({ line: at >= 0 ? 'found' : 'not-found', message: at >= 0 ? `Found ${k} in bucket ${b} after ${at + 1} comparison${at ? 's' : ''}.` : `End of bucket ${b}'s chain — ${k} is not in the table.`, vars: { op: `search ${k}`, k, bucket: b, result: at >= 0 }, state: st(b, at >= 0 ? { [`${b},${at}`]: 'found' } : {}) });
    } else if (op === 'delete') {
      if (at >= 0) {
        chain.splice(at, 1);
        size--;
        t.step({ line: 'delete', message: `Remove ${k} from bucket ${b}'s chain → [${chain.join(', ')}]. Nothing else moves.`, vars: { op: `delete ${k}`, k, bucket: b, size }, state: st(b) });
      } else {
        t.step({ line: 'not-found', message: `End of bucket ${b}'s chain — ${k} is not in the table, nothing to delete.`, vars: { op: `delete ${k}`, k, bucket: b }, state: st(b) });
      }
    }
  }
  const longest = Math.max(0, ...buckets.map((c) => c.length));
  t.step({ line: null, message: `Done: ${size} keys in ${m} buckets (α = ${alpha(size, m)}). Longest chain: ${longest}. With a good hash, chains stay short and operations are O(1 + α) on average.`, vars: { m, size }, state: st() });
  return t.steps;
}

// ── Open addressing with linear probing ─────────────────────────────────────
export const DELETED = 'DEL';

export function traceProbing(m, ops) {
  const slots = Array(m).fill(null);
  let size = 0;
  const t = createTrace({ probes: 0 });
  const st = (slot = null, marks = {}, note) => ({ kind: 'probing', slots, m, size, slot, marks, note });
  const show = (v) => (v === null ? 'empty' : v === DELETED ? 'a tombstone (deleted)' : v);
  t.step({ line: null, message: `Create an array of ${m} slots. h(k) = k mod ${m} is the first slot to try; on a collision try the next slot, wrapping around (linear probing).`, vars: { m, size }, state: st() });

  for (const { op, arg: k } of ops) {
    const h = hashOf(k, m);
    t.step({ line: 'hash', message: `${op} ${k}: h(${k}) = ${k} mod ${m} = ${h} — start probing at slot ${h}.`, vars: { op: `${op} ${k}`, k, home: h }, state: st(h) });
    let found = -1;
    let firstFree = -1;
    let stop = -1;
    for (let p = 0; p < m; p++) {
      const s = (h + p) % m;
      t.count('probes');
      const v = slots[s];
      if (v === k) {
        found = s;
        t.step({ line: 'probe', message: `Slot ${s} holds ${k} — found it.`, vars: { op: `${op} ${k}`, k, slot: s, probe: p + 1 }, state: st(s, { [s]: 'found' }) });
        break;
      }
      if (v === null) {
        stop = s;
        t.step({ line: 'probe', message: `Slot ${s} is empty — ${k} cannot be further along this probe path.`, vars: { op: `${op} ${k}`, k, slot: s, probe: p + 1 }, state: st(s, { [s]: 'active' }) });
        break;
      }
      if (v === DELETED && firstFree < 0) firstFree = s;
      t.step({ line: 'probe', message: `Slot ${s} is ${show(v)} — ${v === DELETED ? 'keep probing (a deleted key may have been in the way)' : `occupied by another key`}; try (${s} + 1) mod ${m} = ${(s + 1) % m}.`, vars: { op: `${op} ${k}`, k, slot: s, probe: p + 1 }, state: st(s, { [s]: 'compare' }) });
    }
    if (op === 'insert') {
      if (found >= 0) {
        t.step({ line: 'insert', message: `${k} is already in slot ${found} — keys are unique, so nothing changes.`, vars: { op: `insert ${k}`, k, slot: found }, state: st(found, { [found]: 'found' }) });
      } else {
        const target = firstFree >= 0 ? firstFree : stop;
        if (target < 0) {
          t.step({ line: 'insert', message: `All ${m} slots were probed and none is free — the table is full. Insert fails (real tables resize before this happens).`, vars: { op: `insert ${k}`, k }, state: st(null, {}, 'Table full!') });
        } else {
          slots[target] = k;
          size++;
          t.step({ line: 'insert', message: `Put ${k} in slot ${target}${firstFree >= 0 ? ' (the first tombstone on the path, reused)' : ''}. Load factor α = n/m = ${alpha(size, m)}.`, vars: { op: `insert ${k}`, k, slot: target, size }, state: st(target, { [target]: 'found' }) });
        }
      }
    } else if (op === 'search') {
      t.step({ line: found >= 0 ? 'found' : 'not-found', message: found >= 0 ? `Found ${k} in slot ${found}.` : `${k} is not in the table.`, vars: { op: `search ${k}`, k, result: found >= 0 }, state: st(found >= 0 ? found : stop, found >= 0 ? { [found]: 'found' } : {}) });
    } else if (op === 'delete') {
      if (found >= 0) {
        slots[found] = DELETED;
        size--;
        t.step({ line: 'delete', message: `Replace ${k} in slot ${found} with a tombstone. Emptying the slot instead would break the probe path of keys stored after it.`, vars: { op: `delete ${k}`, k, slot: found, size }, state: st(found, { [found]: 'eliminated' }) });
      } else {
        t.step({ line: 'not-found', message: `${k} is not in the table, nothing to delete.`, vars: { op: `delete ${k}`, k }, state: st(stop) });
      }
    }
  }
  t.step({ line: null, message: `Done: ${size} keys in ${m} slots (α = ${alpha(size, m)}). Linear probing stays fast while α is small; as the table fills, clusters grow and probes get longer.`, vars: { m, size }, state: st() });
  return t.steps;
}
