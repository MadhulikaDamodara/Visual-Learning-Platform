import { createTrace } from '../engine/trace';

/*
 * Doubly linked list (DSA batch 2). State for DoublyListView:
 *   { nodes: [{ id, val }] in list order, head, tail, pointers: { name: id }, marks, note }
 * Every node has next and prev; the view draws both. Counters: pointer updates, nodes visited.
 */
export function traceDoublyOps(initial, ops) {
  let nextId = 1;
  let nodes = initial.map((val) => ({ id: nextId++, val }));
  const t = createTrace({ 'pointer updates': 0, 'nodes visited': 0 });
  const head = () => nodes[0]?.id ?? null;
  const tail = () => nodes.at(-1)?.id ?? null;
  const st = (pointers = {}, marks = {}, note) => ({ nodes: nodes.map((n) => ({ ...n })), head: head(), tail: tail(), pointers, marks, note });
  const show = () => (nodes.length ? `null ⇄ ${nodes.map((n) => n.val).join(' ⇄ ')} ⇄ null` : 'empty');
  const ptr = (k) => t.count('pointer updates', k);
  t.step({ line: null, message: `Start: ${show()}. Each node links to the next AND the previous node.`, vars: {}, state: st() });
  for (const { op, arg } of ops) {
    if (op === 'pushFront' || op === 'pushBack') {
      const front = op === 'pushFront';
      const node = { id: nextId++, val: arg };
      const empty = nodes.length === 0;
      const neighbour = front ? head() : tail();
      if (front) nodes.unshift(node); else nodes.push(node);
      ptr(empty ? 2 : 3);
      t.step({ line: front ? 'f-link' : 'b-link', message: empty
        ? `${op} ${arg}: the list was empty — the new node is both head and tail.`
        : `${op} ${arg}: link the new node and the old ${front ? 'head' : 'tail'} both ways (${front ? `new.next = old head, old head.prev = new` : `old tail.next = new, new.prev = old tail`}), then move ${front ? 'head' : 'tail'}. O(1). List: ${show()}.`,
      vars: { op, val: arg }, state: st({ [front ? 'head' : 'tail']: node.id, ...(neighbour ? { [front ? 'old head' : 'old tail']: neighbour } : {}) }, { [node.id]: 'found' }) });
    } else if (op === 'popFront' || op === 'popBack') {
      const front = op === 'popFront';
      if (!nodes.length) {
        t.step({ line: 'empty', message: `${op}: the list is empty — nothing to remove.`, vars: { op }, state: st() });
        continue;
      }
      const gone = front ? nodes[0] : nodes.at(-1);
      t.step({ line: front ? 'pf' : 'pb', message: `${op}: remove ${gone.val}. Move ${front ? 'head to head.next and set its prev' : 'tail to tail.prev and set its next'} to null — O(1)${front ? '' : ', thanks to the prev pointer (a singly linked list would need O(n) to find the node before the tail)'}.`, vars: { op, val: gone.val }, state: st({ [front ? 'head' : 'tail']: gone.id }, { [gone.id]: 'compare' }) });
      nodes = nodes.filter((n) => n !== gone);
      ptr(nodes.length ? 2 : 2);
      t.step({ line: front ? 'pf' : 'pb', message: `Removed ${gone.val}. List: ${show()}.`, vars: { op, val: gone.val }, state: st({ head: head(), tail: tail() }) });
    } else if (op === 'delete') {
      let idx = -1;
      for (let i = 0; i < nodes.length; i++) {
        t.count('nodes visited');
        if (nodes[i].val === arg) { idx = i; break; }
        t.step({ line: 'd-walk', message: `delete ${arg}: ${nodes[i].val} ≠ ${arg}, move to the next node.`, vars: { val: arg, at: nodes[i].val }, state: st({ curr: nodes[i].id }, { [nodes[i].id]: 'compare' }) });
      }
      if (idx === -1) {
        t.step({ line: 'd-missing', message: `delete ${arg}: reached null — ${arg} is not in the list.`, vars: { val: arg }, state: st() });
        continue;
      }
      const node = nodes[idx];
      const before = nodes[idx - 1];
      const after = nodes[idx + 1];
      t.step({ line: 'd-unlink', message: `delete ${arg}: found it. Bypass it in both directions: ${before ? `${before.val}.next = ${after ? after.val : 'null'}` : `head = ${after ? after.val : 'null'}`} and ${after ? `${after.val}.prev = ${before ? before.val : 'null'}` : `tail = ${before ? before.val : 'null'}`}. No need to remember the previous node — node.prev already points to it.`, vars: { val: arg }, state: st({ curr: node.id, ...(before ? { prev: before.id } : {}), ...(after ? { next: after.id } : {}) }, { [node.id]: 'compare' }) });
      nodes = nodes.filter((n) => n !== node);
      ptr(2);
      t.step({ line: 'd-unlink', message: `Removed ${arg}. List: ${show()}.`, vars: { val: arg }, state: st({ head: head(), tail: tail() }) });
    } else if (op === 'printReverse') {
      const seen = [];
      for (let i = nodes.length - 1; i >= 0; i--) {
        t.count('nodes visited');
        seen.push(nodes[i].val);
        t.step({ line: 'r-walk', message: `printReverse: at ${nodes[i].val}, follow prev. Printed so far: ${seen.join(' ')}.`, vars: { printed: [...seen] }, state: st({ curr: nodes[i].id }, { [nodes[i].id]: 'active' }) });
      }
      t.step({ line: 'r-walk', message: nodes.length ? `Reached null going backwards. Reverse order: ${seen.join(' ')} — no stack or recursion needed.` : 'printReverse: the list is empty.', vars: { printed: [...seen] }, state: st() });
    }
  }
  t.step({ line: 'done', message: `Final list: ${show()}.`, vars: { values: nodes.map((n) => n.val) }, state: st({ head: head(), tail: tail() }) });
  return t.steps;
}
