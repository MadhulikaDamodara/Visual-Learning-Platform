import { createTrace } from '../engine/trace';

// ── Stack with a fixed capacity (array-based) ───────────────────────────────
export function traceStackOps(ops, capacity) {
  const items = [];
  const output = [];
  const t = createTrace({ operations: 0 });
  const st = (marks = {}, note) => ({ items, capacity, marks, output, note });
  t.step({ line: null, message: `Empty stack with capacity ${capacity}. top = -1 (no elements).`, vars: { top: -1, size: 0 }, state: st() });
  for (const { op, arg } of ops) {
    t.count('operations');
    const top = items.length - 1;
    if (op === 'push') {
      if (items.length === capacity) {
        t.step({ line: 'overflow-check', message: `push ${arg}: the stack is full (size ${capacity} = capacity) → STACK OVERFLOW. The push is rejected.`, vars: { op: `push ${arg}`, top, size: items.length }, state: st({ [top]: 'error' }, 'Overflow!') });
        continue;
      }
      t.step({ line: 'overflow-check', message: `push ${arg}: size ${items.length} < capacity ${capacity}, so there is room.`, vars: { op: `push ${arg}`, top, size: items.length }, state: st() });
      items.push(arg);
      t.step({ line: 'push', message: `Place ${arg} on top. top = ${items.length - 1}. Push is O(1): only the top changes.`, vars: { op: `push ${arg}`, top: items.length - 1, size: items.length }, state: st({ [items.length - 1]: 'found' }) });
    } else {
      if (!items.length) {
        t.step({ line: 'underflow-check', message: `${op}: the stack is empty → STACK UNDERFLOW. There is nothing to ${op === 'pop' ? 'remove' : 'read'}.`, vars: { op, top, size: 0 }, state: st({}, 'Underflow!') });
        continue;
      }
      t.step({ line: 'underflow-check', message: `${op}: the stack is not empty (size ${items.length}).`, vars: { op, top, size: items.length }, state: st({ [top]: 'compare' }) });
      if (op === 'pop') {
        const v = items.pop();
        output.push(v);
        t.step({ line: 'pop', message: `Remove and return the top element ${v}. Last In, First Out. top = ${items.length - 1}.`, vars: { op, returned: v, top: items.length - 1, size: items.length }, state: st() });
      } else {
        t.step({ line: 'peek', message: `Peek returns the top element ${items[top]} without removing it.`, vars: { op, returned: items[top], top, size: items.length }, state: st({ [top]: 'active' }) });
      }
    }
  }
  t.step({ line: null, message: `Done. Stack (bottom → top): [${items.join(', ')}]. Popped in order: [${output.join(', ')}].`, vars: { top: items.length - 1, size: items.length }, state: st() });
  return t.steps;
}

// ── Balanced brackets ───────────────────────────────────────────────────────
const PAIRS = { ')': '(', ']': '[', '}': '{' };

export function traceBalanced(text) {
  const chars = [...text];
  const stack = [];
  const t = createTrace({ pushes: 0, pops: 0 });
  const tapeMarks = {};
  const st = (extra = {}, result = null) => ({ chars, tapeMarks: { ...tapeMarks, ...extra }, stack: [...stack], result });
  t.step({ line: null, message: 'Scan the string left to right. Push every opening bracket; every closing bracket must match the most recent unmatched opener (the stack top).', vars: { i: null, stack: [] }, state: st() });
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if ('([{'.includes(ch)) {
      stack.push({ ch, i });
      t.count('pushes');
      t.step({ line: 'open', message: `'${ch}' is an opening bracket — push it.`, vars: { i, ch, stack: stack.map((s) => s.ch) }, state: st({ [i]: 'current' }) });
      tapeMarks[i] = 'compare';
    } else if (PAIRS[ch]) {
      const top = stack[stack.length - 1];
      if (!top || top.ch !== PAIRS[ch]) {
        t.step({ line: 'mismatch', message: top ? `'${ch}' needs '${PAIRS[ch]}' on top, but the top is '${top.ch}' → NOT balanced.` : `'${ch}' has no opening bracket to match (stack empty) → NOT balanced.`, vars: { i, ch, stack: stack.map((s) => s.ch) }, state: st({ [i]: 'error', ...(top ? { [top.i]: 'error' } : {}) }, false) });
        return t.steps;
      }
      t.step({ line: 'mismatch', message: `'${ch}' — the top of the stack is '${top.ch}', which matches.`, vars: { i, ch, stack: stack.map((s) => s.ch) }, state: st({ [i]: 'current', [top.i]: 'current' }) });
      stack.pop();
      t.count('pops');
      tapeMarks[i] = 'sorted';
      tapeMarks[top.i] = 'sorted';
      t.step({ line: 'match', message: `Pop '${top.ch}': the pair at positions ${top.i} and ${i} is matched.`, vars: { i, ch, stack: stack.map((s) => s.ch) }, state: st() });
    } else {
      t.step({ line: 'scan', message: `'${ch}' is not a bracket — ignore it.`, vars: { i, ch, stack: stack.map((s) => s.ch) }, state: st({ [i]: 'eliminated' }) });
      tapeMarks[i] = 'eliminated';
    }
  }
  const ok = stack.length === 0;
  const left = Object.fromEntries(stack.map((s) => [s.i, 'error']));
  t.step({ line: 'final', message: ok ? 'End of string and the stack is empty — every bracket was matched. BALANCED.' : `End of string but ${stack.length} opening bracket${stack.length > 1 ? 's are' : ' is'} still unmatched → NOT balanced.`, vars: { stack: stack.map((s) => s.ch) }, state: st(left, ok) });
  return t.steps;
}

// ── Simple (unbounded) queue ────────────────────────────────────────────────
export function traceQueueOps(ops) {
  const q = [];
  const output = [];
  const t = createTrace({ operations: 0 });
  const st = (marks = {}, note) => ({ items: q, marks, output, note });
  t.step({ line: null, message: 'Empty queue. Elements join at the REAR and leave from the FRONT (First In, First Out).', vars: { size: 0 }, state: st() });
  for (const { op, arg } of ops) {
    t.count('operations');
    if (op === 'enqueue') {
      q.push(arg);
      t.step({ line: 'enqueue', message: `enqueue ${arg}: add it at the rear. Size = ${q.length}.`, vars: { op: `enqueue ${arg}`, front: q[0], rear: q[q.length - 1], size: q.length }, state: st({ [q.length - 1]: 'found' }) });
    } else if (!q.length) {
      t.step({ line: 'empty-check', message: `${op}: the queue is empty → UNDERFLOW. Nothing to ${op === 'dequeue' ? 'remove' : 'read'}.`, vars: { op, size: 0 }, state: st({}, 'Underflow!') });
    } else {
      t.step({ line: 'empty-check', message: `${op}: the queue is not empty (size ${q.length}).`, vars: { op, front: q[0], size: q.length }, state: st({ 0: 'compare' }) });
      if (op === 'dequeue') {
        const v = q.shift();
        output.push(v);
        t.step({ line: 'dequeue', message: `Remove and return the front element ${v} — the element that has waited longest.`, vars: { op, returned: v, front: q[0] ?? null, size: q.length }, state: st() });
      } else {
        t.step({ line: 'peek', message: `Peek returns the front element ${q[0]} without removing it.`, vars: { op, returned: q[0], size: q.length }, state: st({ 0: 'active' }) });
      }
    }
  }
  t.step({ line: null, message: `Done. Queue (front → rear): [${q.join(', ')}]. Dequeued in order: [${output.join(', ')}].`, vars: { size: q.length }, state: st() });
  return t.steps;
}

// ── Circular queue (fixed array, wrap-around indices) ───────────────────────
export function traceCircularQueue(ops, k) {
  const buf = Array(k).fill(null);
  let front = 0;
  let size = 0;
  const output = [];
  const t = createTrace({ operations: 0 });
  const rearIdx = () => (size === 0 ? null : (front + size - 1) % k);
  const st = (marks = {}, note) => ({ buffer: [...buf], front, rear: rearIdx(), size, capacity: k, marks, output, note });
  t.step({ line: null, message: `Array of capacity ${k}, front = 0, size = 0. The rear position is computed as (front + size) % ${k}, so indices wrap around.`, vars: { front, size, k }, state: st() });
  for (const { op, arg } of ops) {
    t.count('operations');
    if (op === 'enqueue') {
      if (size === k) {
        t.step({ line: 'full-check', message: `enqueue ${arg}: size = capacity = ${k} → the queue is FULL. Rejected.`, vars: { front, size, k }, state: st({}, 'Full!') });
        continue;
      }
      t.step({ line: 'full-check', message: `enqueue ${arg}: size ${size} < ${k}, there is space.`, vars: { front, size, k }, state: st() });
      const rear = (front + size) % k;
      t.step({ line: 'rear', message: `rear = (front + size) % k = (${front} + ${size}) % ${k} = ${rear}${front + size >= k ? ' ← wrapped around to the start!' : ''}.`, vars: { front, size, k, rear }, state: st({ [rear]: 'active' }) });
      buf[rear] = arg;
      size++;
      t.step({ line: 'enqueue', message: `Store ${arg} at index ${rear}; size becomes ${size}.`, vars: { front, size, k, rear }, state: st({ [rear]: 'found' }) });
    } else {
      if (size === 0) {
        t.step({ line: 'empty-check', message: 'dequeue: size = 0 → the queue is EMPTY. Nothing to remove.', vars: { front, size, k }, state: st({}, 'Empty!') });
        continue;
      }
      t.step({ line: 'empty-check', message: `dequeue: size ${size} > 0.`, vars: { front, size, k }, state: st({ [front]: 'compare' }) });
      const v = buf[front];
      buf[front] = null;
      output.push(v);
      t.step({ line: 'dequeue', message: `Take ${v} from index ${front} (the front).`, vars: { front, size, k, returned: v }, state: st({ [front]: 'eliminated' }) });
      const old = front;
      front = (front + 1) % k;
      size--;
      t.step({ line: 'advance', message: `front = (${old} + 1) % ${k} = ${front}${old + 1 === k ? ' ← wrapped around!' : ''}; size = ${size}. No elements are shifted — that is the point of a circular queue.`, vars: { front, size, k }, state: st({ [front]: size ? 'active' : undefined }) });
    }
  }
  t.step({ line: null, message: `Done. Buffer: [${buf.map((x) => (x === null ? '·' : x)).join(', ')}], front = ${front}, size = ${size}. Dequeued: [${output.join(', ')}].`, vars: { front, size, k }, state: st() });
  return t.steps;
}
