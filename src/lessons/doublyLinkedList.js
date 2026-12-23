import { traceDoublyOps } from '../algorithms/doublyLinkedList';
import { DoublyListView } from '../engine/views/StructureViews';
import { listField, opsField } from '../engine/fields';
import { randomInts } from '../engine/inputs';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const DL_OPS = { pushFront: 1, pushBack: 1, popFront: 0, popBack: 0, delete: 1, printReverse: 0 };
const opsLabel = (ops) => ops.map((o) => (o.arg === undefined ? o.op : `${o.op} ${o.arg}`)).join(', ');
const randomOps = (r, n = 4) => Array.from({ length: n }, () => {
  const names = Object.keys(DL_OPS);
  const op = names[Math.floor(r() * names.length)];
  return DL_OPS[op] ? { op, arg: randInt(r, 1, 9) } : { op };
});
function dlMisconceptions({ next }) {
  const out = [];
  const { val, at } = next.vars;
  if (next.line === 'd-walk') out.push(`delete ${val}: reached null — ${val} is not in the list.`);
  if (next.line === 'd-unlink' && at === undefined) out.push(`delete ${val}: reached null — ${val} is not in the list.`);
  if (next.line === 'd-missing') out.push(`delete ${val}: ${val + 1} ≠ ${val}, move to the next node.`);
  return out;
}

export const doublyLinkedList = {
  topicId: 'linked-lists',
  subtopicId: 'doubly-linked-list',
  title: 'Doubly Linked List',
  summary: 'Every node links to the next AND the previous node, so both ends and any known node can be updated in O(1).',
  content: {
    introduction: `In a **doubly linked list** each node has three parts: the value, a **next** pointer and a **prev** pointer. The list keeps both a **head** and a **tail**.

The extra pointer buys:

- **O(1) at both ends** — push and pop at the front and the back without walking the list;
- **O(1) removal of a node you already hold** — node.prev tells you the node before it, which a singly linked list would have to search for;
- **backward traversal** — walk from the tail along prev.

The price: one more pointer per node, and every insertion or deletion must update links in **both** directions.`,
    motivation: 'Browsers\' back/forward history, LRU caches and text editors need fast changes in the middle and at both ends. The doubly linked list (often with a hash map pointing into it) is how they do it.',
    realWorld: ['Browser back / forward navigation', 'LRU caches (hash map + doubly linked list)', 'Undo / redo stacks in editors', 'Music playlists with previous / next', 'Deques (double-ended queues) in standard libraries'],
    concepts: ['next and prev pointers', 'head and tail', 'Updating links in both directions', 'O(1) push/pop at both ends', 'O(1) delete given the node', 'Backward traversal'],
    howItWorks: ['pushFront x: new.next = head; head.prev = new; head = new (empty list: head = tail = new).', 'pushBack x: tail.next = new; new.prev = tail; tail = new.', 'popFront / popBack: move head (tail) one step and clear the dangling pointer.', 'delete x: find the node, then prev.next = node.next and next.prev = node.prev (fixing head / tail at the ends).', 'Traverse backwards: start at tail and follow prev.'],
    complexity: {
      rows: [
        { label: 'Push / pop at either end', value: 'O(1)', note: 'head and tail are known.' },
        { label: 'Delete a given node', value: 'O(1)', note: 'node.prev gives its predecessor.' },
        { label: 'Search / delete by value', value: 'O(n)', note: 'The value must be found first.' },
        { label: 'Space', value: 'O(n)', note: 'Two pointers per node.' },
      ],
      properties: ['Bidirectional', 'No random access', 'Head and tail'],
    },
    advantages: ['O(1) operations at both ends', 'O(1) removal when you hold the node (LRU caches)', 'Can traverse in both directions'],
    limitations: ['More memory per node than a singly linked list', 'Every change must update two directions — easy to break', 'Still O(n) to reach the i-th element'],
    mistakes: [
      { mistake: 'Updating next but forgetting prev (or the reverse).', fix: 'After any change check both: a.next = b must be paired with b.prev = a.' },
      { mistake: 'Not updating tail when removing the last node.', fix: 'Deleting at the back (or the only node) must move tail too.' },
      { mistake: 'Leaving stale pointers on a removed node.', fix: 'Set its prev and next to null so it cannot be followed by mistake.' },
    ],
  },
  visual: {
    fields: [listField('initial', 'Starting list', { minLength: 0, maxLength: 6, min: 1, max: 99 }), opsField('ops', 'Operations', DL_OPS, { maxOps: 6 })],
    defaults: { initial: [10, 20, 30], ops: [{ op: 'pushFront', arg: 5 }, { op: 'pushBack', arg: 40 }, { op: 'delete', arg: 20 }, { op: 'popBack' }, { op: 'printReverse' }] },
    presets: [
      { label: 'Both ends + delete', input: { initial: [10, 20, 30], ops: [{ op: 'pushFront', arg: 5 }, { op: 'pushBack', arg: 40 }, { op: 'delete', arg: 20 }, { op: 'popBack' }, { op: 'printReverse' }] } },
      { label: 'Start empty', input: { initial: [], ops: [{ op: 'pushBack', arg: 1 }, { op: 'pushFront', arg: 2 }, { op: 'popFront' }, { op: 'popFront' }, { op: 'popBack' }] } },
      { label: 'Delete head, tail and a missing value', input: { initial: [3, 6, 9], ops: [{ op: 'delete', arg: 3 }, { op: 'delete', arg: 9 }, { op: 'delete', arg: 7 }] } },
      { label: 'Walk backwards', input: { initial: [1, 2, 3, 4], ops: [{ op: 'printReverse' }] } },
    ],
    random: () => ({ initial: randomInts(3, 1, 9), ops: randomOps(Math.random) }),
    trace: ({ initial, ops }) => traceDoublyOps(initial, ops),
    View: DoublyListView,
    legend: [{ mark: 'found', label: 'New node' }, { mark: 'compare', label: 'Being checked / removed' }, { mark: 'active', label: 'Visited (backwards)' }],
  },
  code: {
    pseudo: `pushFront(x): n ← Node(x); n.next ← head; if head then head.prev ← n else tail ← n; head ← n   //@f-link
pushBack(x):  n ← Node(x); n.prev ← tail; if tail then tail.next ← n else head ← n; tail ← n   //@b-link
popFront(): if head = null then return                                          //@empty
            head ← head.next; if head then head.prev ← null else tail ← null    //@pf
popBack():  tail ← tail.prev; if tail then tail.next ← null else head ← null    //@pb
delete(x):  n ← head
            while n ≠ null and n.val ≠ x do n ← n.next                         //@d-walk
            if n = null then return "not found"                                 //@d-missing
            link n.prev ↔ n.next (fix head/tail at the ends)                    //@d-unlink
printReverse(): n ← tail; while n do print n.val; n ← n.prev                   //@r-walk
print the final list                                                            //@done`,
    python: `class Node:
    def __init__(self, val):
        self.val, self.prev, self.next = val, None, None


class DList:
    def __init__(self):
        self.head = self.tail = None

    def push_front(self, x):
        n = Node(x)
        n.next = self.head
        if self.head: self.head.prev = n
        else: self.tail = n
        self.head = n                                    #@f-link

    def push_back(self, x):
        n = Node(x)
        n.prev = self.tail
        if self.tail: self.tail.next = n
        else: self.head = n
        self.tail = n                                    #@b-link

    def pop_front(self):
        if not self.head: return                         #@empty
        self.head = self.head.next
        if self.head: self.head.prev = None
        else: self.tail = None                           #@pf

    def pop_back(self):
        if not self.tail: return
        self.tail = self.tail.prev
        if self.tail: self.tail.next = None
        else: self.head = None                           #@pb

    def delete(self, x):
        n = self.head
        while n and n.val != x:
            n = n.next                                   #@d-walk
        if not n: return False                           #@d-missing
        if n.prev: n.prev.next = n.next
        else: self.head = n.next
        if n.next: n.next.prev = n.prev
        else: self.tail = n.prev                         #@d-unlink
        return True

    def reverse_values(self):
        out, n = [], self.tail
        while n:
            out.append(n.val)
            n = n.prev                                   #@r-walk
        return out

    def values(self):
        out, n = [], self.head
        while n:
            out.append(n.val)
            n = n.next
        return out


d = DList()
for v in [10, 20, 30]: d.push_back(v)
d.push_front(5); d.push_back(40); d.delete(20); d.pop_back()
print(d.values(), d.reverse_values())                    #@done`,
    cpp: `#include <iostream>
using namespace std;

struct Node { int val; Node* prev = nullptr; Node* next = nullptr; Node(int v) : val(v) {} };

struct DList {
    Node* head = nullptr;
    Node* tail = nullptr;
    void pushFront(int x) {
        Node* n = new Node(x);
        n->next = head;
        if (head) head->prev = n; else tail = n;
        head = n;                                                    //@f-link
    }
    void pushBack(int x) {
        Node* n = new Node(x);
        n->prev = tail;
        if (tail) tail->next = n; else head = n;
        tail = n;                                                    //@b-link
    }
    void popFront() {
        if (!head) return;                                           //@empty
        Node* old = head; head = head->next;
        if (head) head->prev = nullptr; else tail = nullptr;         //@pf
        delete old;
    }
    void popBack() {
        if (!tail) return;
        Node* old = tail; tail = tail->prev;
        if (tail) tail->next = nullptr; else head = nullptr;         //@pb
        delete old;
    }
    bool remove(int x) {
        Node* n = head;
        while (n && n->val != x) n = n->next;                        //@d-walk
        if (!n) return false;                                        //@d-missing
        if (n->prev) n->prev->next = n->next; else head = n->next;
        if (n->next) n->next->prev = n->prev; else tail = n->prev;   //@d-unlink
        delete n;
        return true;
    }
    void printReverse() {
        for (Node* n = tail; n; n = n->prev) cout << n->val << " ";  //@r-walk
        cout << endl;
    }
};

int main() {
    DList d;
    for (int v : {10, 20, 30}) d.pushBack(v);
    d.pushFront(5); d.pushBack(40); d.remove(20); d.popBack();
    for (Node* n = d.head; n; n = n->next) cout << n->val << " ";    //@done
    cout << "| ";
    d.printReverse();
}`,
    java: `public class DoublyLinkedList {
    static class Node { int val; Node prev, next; Node(int v) { val = v; } }
    Node head, tail;

    void pushFront(int x) {
        Node n = new Node(x);
        n.next = head;
        if (head != null) head.prev = n; else tail = n;
        head = n;                                                    //@f-link
    }
    void pushBack(int x) {
        Node n = new Node(x);
        n.prev = tail;
        if (tail != null) tail.next = n; else head = n;
        tail = n;                                                    //@b-link
    }
    void popFront() {
        if (head == null) return;                                    //@empty
        head = head.next;
        if (head != null) head.prev = null; else tail = null;        //@pf
    }
    void popBack() {
        if (tail == null) return;
        tail = tail.prev;
        if (tail != null) tail.next = null; else head = null;        //@pb
    }
    boolean delete(int x) {
        Node n = head;
        while (n != null && n.val != x) n = n.next;                  //@d-walk
        if (n == null) return false;                                 //@d-missing
        if (n.prev != null) n.prev.next = n.next; else head = n.next;
        if (n.next != null) n.next.prev = n.prev; else tail = n.prev;   //@d-unlink
        return true;
    }
    String reverse() {
        StringBuilder s = new StringBuilder();
        for (Node n = tail; n != null; n = n.prev) s.append(n.val).append(' ');   //@r-walk
        return s.toString().trim();
    }

    public static void main(String[] args) {
        DoublyLinkedList d = new DoublyLinkedList();
        for (int v : new int[]{10, 20, 30}) d.pushBack(v);
        d.pushFront(5); d.pushBack(40); d.delete(20); d.popBack();
        StringBuilder s = new StringBuilder();
        for (Node n = d.head; n != null; n = n.next) s.append(n.val).append(' ');
        System.out.println(s.toString().trim() + " | " + d.reverse());   //@done
    }
}`,
  },
  lineNotes: {
    'f-link': 'Link the new node and the old head in both directions, then make it the head (and the tail if the list was empty).',
    'b-link': 'Link the old tail and the new node in both directions, then make it the tail.',
    empty: 'Nothing to remove from an empty list.',
    pf: 'Move head forward and clear the new head\'s prev (or tail too if the list became empty).',
    pb: 'Move tail back along prev — O(1) because of the prev pointer.',
    'd-walk': 'Search for the value from the head.',
    'd-missing': 'Reached the end without finding it.',
    'd-unlink': 'Make the neighbours point past the node in both directions; at an end, move head or tail instead.',
    'r-walk': 'Walk backwards from the tail using prev.',
    done: 'The final list, read forwards (and backwards).',
  },
  predict: { misconceptions: dlMisconceptions },
  practice: (rng) => [
    { id: 'dl-mcq-1', type: 'mcq', prompt: 'Which operation is O(1) in a doubly linked list but O(n) in a singly linked list with a tail pointer?', options: ['pushBack', 'popBack (remove the last node)', 'pushFront', 'search'], answer: 1, explanation: 'Removing the tail needs the node before it: tail.prev gives it at once; a singly linked list must walk from the head.', hint: 'Which node do you need to update when removing the tail?' },
    { id: 'dl-mcq-2', type: 'mcq', prompt: 'You delete node B in A ⇄ B ⇄ C. Which two assignments are needed?', options: ['A.next = C and C.prev = A', 'A.next = C only', 'B.next = null and B.prev = null only', 'A.prev = C and C.next = A'], answer: 0, explanation: 'Both neighbours must skip B: the forward link from A and the backward link from C.', hint: 'Fix both directions.' },
    { id: 'dl-mcq-3', type: 'mcq', prompt: 'Start 10 ⇄ 20 ⇄ 30; pushFront 5, pushBack 40, delete 20, popBack. What is the list?', options: ['5 ⇄ 10 ⇄ 30', '5 ⇄ 10 ⇄ 30 ⇄ 40', '10 ⇄ 30 ⇄ 40', '5 ⇄ 30'], answer: 0, explanation: '5,10,20,30,40 → delete 20 → 5,10,30,40 → popBack → 5,10,30.', hint: 'Run the default example.', check: () => traceDoublyOps([10, 20, 30], [{ op: 'pushFront', arg: 5 }, { op: 'pushBack', arg: 40 }, { op: 'delete', arg: 20 }, { op: 'popBack' }]).at(-1).vars.values.join(',') === '5,10,30' },
    traceState({
      id: 'dl-trace-1', trace: (i) => traceDoublyOps(i.initial, i.ops), input: { initial: [1, 2, 3], ops: [{ op: 'pushFront', arg: 9 }, { op: 'delete', arg: 2 }, { op: 'pushBack', arg: 4 }] }, rng,
      randomInput: (r) => ({ initial: randomInts(3, 1, 9, r), ops: randomOps(r, 3) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.values,
      prompt: (i) => `Start [${i.initial.join(', ')}], then ${opsLabel(i.ops)}. Type the final list from head to tail.`,
      explanation: (i) => `Final list: ${traceDoublyOps(i.initial, i.ops).at(-1).vars.values.join(', ') || '(empty)'}.`,
      hint: 'Apply each operation to the list in order; printReverse does not change it.',
    }),
    predictNext({
      id: 'dl-next-1', trace: (i) => traceDoublyOps(i.initial, i.ops), input: { initial: [4, 8, 15, 16], ops: [{ op: 'delete', arg: 15 }] }, rng,
      randomInput: (r) => { const initial = randomInts(4, 1, 9, r); return { initial, ops: [{ op: 'delete', arg: initial[randInt(r, 1, 3)] }] }; },
      inputLabel: (i) => `list [${i.initial.join(', ')}], ${opsLabel(i.ops)}`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 1 && s.line === 'd-walk' && ['d-walk', 'd-unlink'].includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: dlMisconceptions,
    }),
    { id: 'dl-err-1', type: 'find-error', prompt: 'After this delete, walking the list BACKWARDS still shows the removed node. Which line is missing or wrong?', code: `def delete(self, n):
    if n.prev: n.prev.next = n.next
    else: self.head = n.next
    if n.next: n.next.next = n.prev
    else: self.tail = n.prev`, options: ['if n.prev: n.prev.next = n.next', 'else: self.head = n.next', 'if n.next: n.next.next = n.prev', 'else: self.tail = n.prev'], answer: 2, explanation: 'It must be n.next.prev = n.prev — the backward link of the following node still points at the deleted node.', hint: 'Which pointer does backward traversal follow?' },
  ],
};

export default [doublyLinkedList];
