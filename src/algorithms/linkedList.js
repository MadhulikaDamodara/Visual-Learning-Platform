import { createTrace } from '../engine/trace';

/*
 * Linked-list state for the view:
 *   nodes:    [{ id, val, next }]  — drawn left→right in array order; `next` is a node id or null
 *   head:     id | null
 *   pointers: { name: id | null }  — labels drawn under nodes (curr, prev, nxt …)
 *   marks:    { id: markType }
 */

// ── Singly linked list operations ───────────────────────────────────────────
export function traceLinkedListOps(initial, ops) {
  let nextId = 1;
  const nodes = initial.map((val) => ({ id: nextId++, val, next: null }));
  nodes.forEach((n, i) => { n.next = nodes[i + 1]?.id ?? null; });
  let head = nodes[0]?.id ?? null;
  const t = createTrace({ 'nodes visited': 0 });
  const byId = (id) => nodes.find((n) => n.id === id);
  const st = (pointers = {}, marks = {}, note) => ({ nodes, head, pointers, marks, note });
  const listStr = () => {
    const out = [];
    for (let c = head; c !== null; c = byId(c).next) out.push(byId(c).val);
    return out.length ? out.join(' → ') + ' → null' : 'null (empty)';
  };
  t.step({ line: null, message: `Start: ${listStr()}.`, vars: { head: head ? byId(head).val : null }, state: st() });

  for (const { op, arg } of ops) {
    if (op === 'insertHead') {
      const node = { id: nextId++, val: arg, next: null };
      nodes.unshift(node);
      t.step({ line: 'h-new', message: `insertHead ${arg}: create a new node holding ${arg}.`, vars: { val: arg }, state: st({ new: node.id }, { [node.id]: 'active' }) });
      node.next = head;
      t.step({ line: 'h-link', message: `Point the new node's next at the current head${head ? ` (${byId(head).val})` : ' (null)'}.`, vars: { val: arg }, state: st({ new: node.id, head }, { [node.id]: 'active' }) });
      head = node.id;
      t.step({ line: 'h-set', message: `Move head to the new node. Done in O(1) — no traversal needed. List: ${listStr()}.`, vars: { val: arg }, state: st({ head }, { [node.id]: 'found' }) });
    } else if (op === 'insertTail') {
      const node = { id: nextId++, val: arg, next: null };
      t.step({ line: 't-new', message: `insertTail ${arg}: create a new node holding ${arg} (its next is null).`, vars: { val: arg }, state: st({}, {}) });
      if (head === null) {
        nodes.push(node);
        head = node.id;
        t.step({ line: 't-empty', message: `The list is empty, so the new node simply becomes the head. List: ${listStr()}.`, vars: { val: arg }, state: st({ head }, { [node.id]: 'found' }) });
        continue;
      }
      let curr = head;
      t.count('nodes visited');
      t.step({ line: 't-walk', message: `Start at the head (${byId(curr).val}) and walk until a node whose next is null.`, vars: { val: arg, curr: byId(curr).val }, state: st({ curr }, { [curr]: 'compare' }) });
      while (byId(curr).next !== null) {
        curr = byId(curr).next;
        t.count('nodes visited');
        t.step({ line: 't-walk', message: `curr = ${byId(curr).val}${byId(curr).next === null ? ' — its next is null, this is the tail.' : '; keep walking.'}`, vars: { val: arg, curr: byId(curr).val }, state: st({ curr }, { [curr]: 'compare' }) });
      }
      nodes.push(node);
      byId(curr).next = node.id;
      t.step({ line: 't-link', message: `Set tail.next to the new node. Inserting at the tail costs O(n) because we had to walk the whole list. List: ${listStr()}.`, vars: { val: arg }, state: st({ curr }, { [node.id]: 'found' }) });
    } else if (op === 'search') {
      let curr = head;
      let idx = 0;
      if (curr === null) {
        t.step({ line: 's-none', message: `search ${arg}: the list is empty → not found.`, vars: { target: arg }, state: st() });
        continue;
      }
      let found = false;
      while (curr !== null) {
        t.count('nodes visited');
        const hit = byId(curr).val === arg;
        t.step({ line: 's-compare', message: `search ${arg}: node ${idx} holds ${byId(curr).val} — ${hit ? 'match!' : 'not it.'}`, vars: { target: arg, curr: byId(curr).val, index: idx }, state: st({ curr }, { [curr]: hit ? 'found' : 'compare' }) });
        if (hit) { found = true; break; }
        curr = byId(curr).next;
        idx++;
        if (curr !== null) t.step({ line: 's-next', message: `Follow next to node ${idx}.`, vars: { target: arg, curr: byId(curr).val, index: idx }, state: st({ curr }, {}) });
      }
      t.step({ line: found ? 's-found' : 's-none', message: found ? `Found ${arg} at position ${idx}. Linked lists have no random access, so search is O(n).` : `Reached null — ${arg} is not in the list.`, vars: { target: arg, result: found ? idx : -1 }, state: st(found ? { curr } : {}, found ? { [curr]: 'found' } : {}) });
    } else if (op === 'delete') {
      if (head === null) {
        t.step({ line: 'd-none', message: `delete ${arg}: the list is empty — nothing to delete.`, vars: { target: arg }, state: st() });
        continue;
      }
      t.count('nodes visited');
      if (byId(head).val === arg) {
        t.step({ line: 'd-head', message: `delete ${arg}: the head itself holds ${arg}.`, vars: { target: arg }, state: st({ head }, { [head]: 'swap' }) });
        const old = head;
        head = byId(head).next;
        nodes.splice(nodes.findIndex((n) => n.id === old), 1);
        t.step({ line: 'd-unlink-head', message: `Move head to the next node; the old head is unlinked (garbage-collected / freed). O(1). List: ${listStr()}.`, vars: { target: arg }, state: st({ head }, {}) });
        continue;
      }
      let prev = head;
      t.step({ line: 'd-head', message: `delete ${arg}: the head (${byId(head).val}) is not it. Walk with prev, checking prev.next.`, vars: { target: arg, prev: byId(prev).val }, state: st({ prev }, { [prev]: 'compare' }) });
      let done = false;
      while (byId(prev).next !== null) {
        const nxt = byId(prev).next;
        t.count('nodes visited');
        const hit = byId(nxt).val === arg;
        t.step({ line: 'd-compare', message: `prev.next holds ${byId(nxt).val} — ${hit ? 'that is the node to delete.' : 'not it.'}`, vars: { target: arg, prev: byId(prev).val, 'prev.next': byId(nxt).val }, state: st({ prev, target: nxt }, { [nxt]: hit ? 'swap' : 'compare' }) });
        if (hit) {
          byId(prev).next = byId(nxt).next;
          t.step({ line: 'd-unlink', message: `Bypass it: prev.next = prev.next.next. The node holding ${arg} is no longer reachable.`, vars: { target: arg, prev: byId(prev).val }, state: st({ prev }, { [nxt]: 'eliminated' }) });
          nodes.splice(nodes.findIndex((n) => n.id === nxt), 1);
          t.step({ line: 'd-unlink', message: `Deleted. List: ${listStr()}.`, vars: { target: arg }, state: st({}, {}) });
          done = true;
          break;
        }
        prev = nxt;
        t.step({ line: 'd-walk', message: `Advance prev to ${byId(prev).val}.`, vars: { target: arg, prev: byId(prev).val }, state: st({ prev }, {}) });
      }
      if (!done) t.step({ line: 'd-none', message: `Reached the end — ${arg} is not in the list, nothing deleted.`, vars: { target: arg }, state: st() });
    }
  }
  t.step({ line: null, message: `Final list: ${listStr()}.`, vars: {}, state: st({ head }) });
  return t.steps;
}

// ── Iterative reversal ──────────────────────────────────────────────────────
export function traceReverse(values) {
  const nodes = values.map((val, i) => ({ id: i + 1, val, next: i + 2 <= values.length ? i + 2 : null }));
  let head = nodes.length ? 1 : null;
  const t = createTrace({ 'links reversed': 0 });
  const val = (id) => (id === null ? null : nodes[id - 1].val);
  const st = (pointers, marks = {}) => ({ nodes, head, pointers, marks });
  let prev = null;
  let curr = head;
  t.step({ line: 'init', message: 'prev = null, curr = head. We will turn every next pointer around, one node at a time.', vars: { prev: null, curr: val(curr), nxt: null }, state: st({ curr }, {}) });
  while (curr !== null) {
    t.step({ line: 'loop', message: `curr (${val(curr)}) is not null, so process it.`, vars: { prev: val(prev), curr: val(curr), nxt: null }, state: st({ prev, curr }, { [curr]: 'active' }) });
    const nxt = nodes[curr - 1].next;
    t.step({ line: 'save-next', message: `Save nxt = curr.next (${nxt === null ? 'null' : val(nxt)}) — once we redirect curr.next we would otherwise lose the rest of the list.`, vars: { prev: val(prev), curr: val(curr), nxt: val(nxt) }, state: st({ prev, curr, nxt }, { [curr]: 'active' }) });
    nodes[curr - 1].next = prev;
    t.count('links reversed');
    t.step({ line: 'reverse-link', message: `Reverse the link: curr.next = prev, so ${val(curr)} now points to ${prev === null ? 'null' : val(prev)}.`, vars: { prev: val(prev), curr: val(curr), nxt: val(nxt) }, state: st({ prev, curr, nxt }, { [curr]: 'swap' }) });
    prev = curr;
    t.step({ line: 'advance-prev', message: `Move prev forward to ${val(prev)}.`, vars: { prev: val(prev), curr: val(curr), nxt: val(nxt) }, state: st({ prev, curr, nxt }, { [prev]: 'sorted' }) });
    curr = nxt;
    t.step({ line: 'advance-curr', message: curr === null ? 'Move curr to nxt, which is null — every link has been reversed.' : `Move curr forward to ${val(curr)}.`, vars: { prev: val(prev), curr: val(curr), nxt: val(nxt) }, state: st({ prev, curr }, {}) });
  }
  head = prev;
  const out = [];
  for (let c = head; c !== null; c = nodes[c - 1].next) out.push(val(c));
  t.step({ line: 'done', message: `Return prev as the new head: ${out.length ? `${out.join(' → ')} → null` : 'null'}. O(n) time, O(1) extra space.`, vars: { prev: val(prev), curr: null }, state: st({ head }, Object.fromEntries(nodes.map((n) => [n.id, 'sorted']))) });
  return t.steps;
}

/** Reads a list state back into an array of values (used by tests and practice). */
export function listValues(state) {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const out = [];
  const seen = new Set();
  for (let c = state.head; c !== null && c !== undefined && !seen.has(c); c = byId.get(c)?.next ?? null) {
    seen.add(c);
    out.push(byId.get(c).val);
  }
  return out;
}
