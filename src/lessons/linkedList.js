import { listValues, traceLinkedListOps, traceReverse } from '../algorithms/linkedList';
import { LinkedListView } from '../engine/views/StructureViews';
import { listField, opsField } from '../engine/fields';
import { randomDistinct, randomInts } from '../engine/inputs';
import { pickOne, predictNext, randInt, shuffled, traceState } from '../practice/generators';

// ── Practice helpers (Stage 1 audit ED-01 / ED-02) ──────────────────────────
const arrow = (vals) => (vals.length ? `${vals.join(' → ')} → null` : 'null (empty)');
const opsLabel = (ops) => ops.map((o) => `${o.op} ${o.arg}`).join(', ');
function randomListOps(rng) {
  const [a, b, c, x, y] = shuffled(rng, Array.from({ length: 20 }, (_, k) => k + 1));
  const initial = [a, b, c];
  const op = () => pickOne(rng, [
    { op: 'insertHead', arg: x }, { op: 'insertTail', arg: y },
    { op: 'delete', arg: pickOne(rng, [b, c, x]) }, { op: 'search', arg: pickOne(rng, [b, c, y]) },
  ]);
  return { initial, ops: [op(), op()] };
}
const beforeLines = (lines) => (steps, rng) => {
  const idx = steps.map((s, k) => (k > 0 && lines.includes(steps[k + 1]?.line) && !steps[k + 1].message.startsWith('Deleted') ? k : -1)).filter((k) => k > 0);
  return idx.length ? pickOne(rng, idx) : -1;
};
function listMisconceptions({ cur, next }) {
  const vals = listValues(cur.state);
  const out = [];
  if (next.line === 'h-link') {
    const v = next.vars.val;
    out.push(`Move head to the new node. Done in O(1) — no traversal needed. List: ${arrow([v])}.`); // moves head first and loses the list
    out.push(`Point the new node's next at the current head (null).`);
    if (vals.length > 1) out.push(`Point the new node's next at the current head (${vals[1]}).`);
  } else if (next.line === 'h-set') {
    const v = next.vars.val;
    out.push(`Move head to the new node. Done in O(1) — no traversal needed. List: ${arrow([v])}.`);
    out.push(`Move head to the new node. Done in O(1) — no traversal needed. List: ${arrow([...vals.filter((x) => x !== v), v])}.`); // thinks it went to the end
  } else if (next.line === 's-compare') {
    const { target, curr, index } = next.vars;
    out.push(`search ${target}: node ${index} holds ${curr} — ${curr === target ? 'not it.' : 'match!'}`);
    out.push(`search ${target}: node ${index + 1} holds ${curr} — ${curr === target ? 'match!' : 'not it.'}`); // miscounts positions
    if (index > 0) out.push(`search ${target}: node 0 holds ${vals[0]} — ${vals[0] === target ? 'match!' : 'not it.'}`); // restarts at the head
  } else if (next.line === 'd-compare') {
    const { target, prev } = next.vars;
    const pn = next.vars['prev.next'];
    out.push(`prev.next holds ${pn} — ${pn === target ? 'not it.' : 'that is the node to delete.'}`);
    out.push(`prev.next holds ${prev} — ${prev === target ? 'that is the node to delete.' : 'not it.'}`); // checks prev instead of prev.next
    out.push(`Advance prev to ${pn}.`); // moves without checking
  } else if (next.line === 'd-unlink') {
    const { target, prev } = next.vars;
    out.push(`Deleted. List: ${arrow(vals.filter((x) => x !== prev))}.`); // removes prev instead
    out.push(`Advance prev to ${target}.`);
    out.push(`Move head to the next node; the old head is unlinked (garbage-collected / freed). O(1). List: ${arrow(vals.slice(1))}.`);
  }
  return out;
}

function reverseMisconceptions({ cur, next }) {
  const { prev: P, curr: C, nxt: N } = cur.vars;
  const nul = (v) => (v === null ? 'null' : v);
  const curr = (v) => (v === null ? 'Move curr to nxt, which is null — every link has been reversed.' : `Move curr forward to ${v}.`);
  switch (next.line) {
    case 'save-next': return [`Reverse the link: curr.next = prev, so ${C} now points to ${nul(P)}.`, `Save nxt = curr.next (${nul(P)}) — once we redirect curr.next we would otherwise lose the rest of the list.`, `Move prev forward to ${C}.`];
    case 'reverse-link': return [N !== P ? `Reverse the link: curr.next = prev, so ${C} now points to ${nul(N)}.` : null, `Move prev forward to ${C}.`, curr(N)];
    case 'advance-prev': return [curr(N), N !== null ? `Move prev forward to ${N}.` : null, P !== null ? `Move prev forward to ${P}.` : null];
    case 'advance-curr': return [N === null ? `Move curr forward to ${C}.` : curr(null), `curr (${C}) is not null, so process it.`, N !== null ? `Move curr forward to ${C}.` : null];
    default: return [];
  }
}

const LL_OPS = { insertHead: 1, insertTail: 1, delete: 1, search: 1 };

export const singlyLinkedList = {
  topicId: 'linked-lists',
  subtopicId: 'singly-linked-list',
  title: 'Singly Linked List',
  summary: 'Nodes that each hold a value and a pointer to the next node.',
  content: {
    introduction: `A **singly linked list** is a chain of **nodes**. Each node stores a **value** and a **next** pointer to the following node; the last node's next is **null**. The list itself only remembers the **head** (first node).

Unlike an array, nodes are not stored contiguously, so there is no index formula: to reach the k-th node you must follow k pointers.`,
    motivation: 'Linked lists show how data structures are built from references (pointers). They make insertion and deletion at a known position O(1) — no shifting — and they are the building block of stacks, queues, hash-table chains and adjacency lists.',
    realWorld: ['Hash table collision chains (separate chaining)', 'Adjacency lists for graphs', 'Free-memory lists inside memory allocators', 'Undo history and music playlists', 'Implementing stacks and queues'],
    concepts: ['Node = value + next pointer', 'head pointer; null marks the end', 'Traversal by following pointers', 'Pointer rewiring for insert/delete', 'No random access: O(n) to reach position k', 'Extra memory per node for the pointer'],
    howItWorks: [
      'insertHead(x): create a node, set node.next = head, then head = node. O(1).',
      'insertTail(x): walk from head to the node whose next is null, then link the new node after it. O(n) without a tail pointer.',
      'search(x): follow next pointers from head, comparing each value. O(n).',
      'delete(x): find the node BEFORE the target (prev), then set prev.next = prev.next.next. Deleting the head just moves head.',
    ],
    complexity: {
      rows: [
        { label: 'Insert at head', value: 'O(1)', note: 'Two pointer assignments.' },
        { label: 'Insert at tail', value: 'O(n)', note: 'Must walk to the last node (O(1) if you also keep a tail pointer).' },
        { label: 'Search / access k-th', value: 'O(n)', note: 'Follow pointers one at a time.' },
        { label: 'Delete (after finding)', value: 'O(1)', note: 'Rewire one pointer; finding the node is O(n).' },
      ],
      properties: ['Dynamic size', 'Non-contiguous memory', 'Sequential access only'],
    },
    advantages: ['Grows and shrinks one node at a time — no resizing', 'O(1) insertion/deletion when you already have the previous node', 'No shifting of elements'],
    limitations: ['No random access: reaching index k is O(n)', 'Extra memory for every pointer', 'Poor cache locality (nodes scattered in memory)', 'Easy to lose the rest of the list with a wrong pointer update'],
    mistakes: [
      { mistake: 'In insertHead, setting head = node before node.next = head.', fix: 'Then node.next points to itself and the old list is lost. Link the new node to the old head FIRST.' },
      { mistake: 'Deleting by walking to the target node itself.', fix: 'In a singly linked list you cannot go back. Stop at the node BEFORE the target (check prev.next).' },
      { mistake: 'Forgetting the empty-list and delete-the-head cases.', fix: 'Handle head == null and head.val == target separately (or use a dummy head node).' },
      { mistake: 'Accessing curr.next.val without checking curr.next is not null.', fix: 'Always check for null before dereferencing.' },
    ],
  },
  visual: {
    fields: [
      listField('initial', 'Initial list', { minLength: 0, maxLength: 6 }, 'Up to 6 values (may be empty)'),
      opsField('ops', 'Operations', LL_OPS, { maxOps: 6 }),
    ],
    defaults: { initial: [10, 25, 37], ops: [{ op: 'insertHead', arg: 5 }, { op: 'insertTail', arg: 48 }, { op: 'search', arg: 37 }, { op: 'delete', arg: 25 }] },
    presets: [
      { label: 'Mixed operations', input: { initial: [10, 25, 37], ops: [{ op: 'insertHead', arg: 5 }, { op: 'insertTail', arg: 48 }, { op: 'search', arg: 37 }, { op: 'delete', arg: 25 }] } },
      { label: 'Build from empty', input: { initial: [], ops: [{ op: 'insertTail', arg: 1 }, { op: 'insertTail', arg: 2 }, { op: 'insertHead', arg: 0 }] } },
      { label: 'Delete the head', input: { initial: [4, 8, 15], ops: [{ op: 'delete', arg: 4 }] } },
      { label: 'Search for a missing value', input: { initial: [3, 6, 9], ops: [{ op: 'search', arg: 7 }, { op: 'delete', arg: 7 }] } },
    ],
    trace: ({ initial, ops }) => traceLinkedListOps(initial, ops),
    View: LinkedListView,
    legend: [{ mark: 'active', label: 'New node' }, { mark: 'compare', label: 'Visited / compared' }, { mark: 'found', label: 'Inserted / found' }, { mark: 'swap', label: 'To be deleted' }],
  },
  code: {
    pseudo: `procedure insertHead(x)
  node ← new Node(x)                  //@h-new
  node.next ← head                    //@h-link
  head ← node                         //@h-set

procedure insertTail(x)
  node ← new Node(x)                  //@t-new
  if head = null then head ← node; return   //@t-empty
  curr ← head
  while curr.next ≠ null do curr ← curr.next   //@t-walk
  curr.next ← node                    //@t-link

function search(x)
  curr ← head
  while curr ≠ null do
    if curr.val = x then return true  //@s-compare,s-found
    curr ← curr.next                  //@s-next
  return false                        //@s-none

procedure delete(x)
  if head = null then return          //@d-none
  if head.val = x then                //@d-head
    head ← head.next; return          //@d-unlink-head
  prev ← head
  while prev.next ≠ null do
    if prev.next.val = x then         //@d-compare
      prev.next ← prev.next.next; return   //@d-unlink
    prev ← prev.next                  //@d-walk`,
    python: `class Node:
    def __init__(self, val):
        self.val = val
        self.next = None


class LinkedList:
    def __init__(self):
        self.head = None

    def insert_head(self, val):
        node = Node(val)                     #@h-new
        node.next = self.head                #@h-link
        self.head = node                     #@h-set

    def insert_tail(self, val):
        node = Node(val)                     #@t-new
        if self.head is None:
            self.head = node                 #@t-empty
            return
        curr = self.head
        while curr.next is not None:         #@t-walk
            curr = curr.next
        curr.next = node                     #@t-link

    def search(self, val):
        curr = self.head
        while curr is not None:
            if curr.val == val:              #@s-compare
                return True                  #@s-found
            curr = curr.next                 #@s-next
        return False                         #@s-none

    def delete(self, val):
        if self.head is None:
            return False                     #@d-none
        if self.head.val == val:             #@d-head
            self.head = self.head.next       #@d-unlink-head
            return True
        prev = self.head
        while prev.next is not None:
            if prev.next.val == val:         #@d-compare
                prev.next = prev.next.next   #@d-unlink
                return True
            prev = prev.next                 #@d-walk
        return False

    def to_list(self):
        out, curr = [], self.head
        while curr:
            out.append(curr.val)
            curr = curr.next
        return out


ll = LinkedList()
for v in (10, 25, 37):
    ll.insert_tail(v)
ll.insert_head(5)
ll.delete(25)
print(ll.to_list(), ll.search(37))`,
    cpp: `#include <iostream>
using namespace std;

struct Node {
    int val;
    Node* next;
    Node(int v) : val(v), next(nullptr) {}
};

struct LinkedList {
    Node* head = nullptr;

    void insertHead(int val) {
        Node* node = new Node(val);          //@h-new
        node->next = head;                   //@h-link
        head = node;                         //@h-set
    }

    void insertTail(int val) {
        Node* node = new Node(val);          //@t-new
        if (head == nullptr) { head = node; return; }   //@t-empty
        Node* curr = head;
        while (curr->next != nullptr)        //@t-walk
            curr = curr->next;
        curr->next = node;                   //@t-link
    }

    bool search(int val) {
        for (Node* curr = head; curr != nullptr; curr = curr->next) {   //@s-next
            if (curr->val == val) return true;   //@s-compare,s-found
        }
        return false;                        //@s-none
    }

    bool remove(int val) {
        if (head == nullptr) return false;   //@d-none
        if (head->val == val) {              //@d-head
            Node* old = head;
            head = head->next;               //@d-unlink-head
            delete old;
            return true;
        }
        for (Node* prev = head; prev->next != nullptr; prev = prev->next) {   //@d-walk
            if (prev->next->val == val) {    //@d-compare
                Node* gone = prev->next;
                prev->next = gone->next;     //@d-unlink
                delete gone;
                return true;
            }
        }
        return false;
    }

    ~LinkedList() {
        while (head) { Node* n = head->next; delete head; head = n; }
    }
};

int main() {
    LinkedList ll;
    ll.insertTail(10); ll.insertTail(25); ll.insertTail(37);
    ll.insertHead(5);
    ll.remove(25);
    for (Node* c = ll.head; c; c = c->next) cout << c->val << " ";
    cout << boolalpha << ll.search(37) << endl;
}`,
    java: `public class SinglyLinkedList {
    static class Node {
        int val;
        Node next;
        Node(int val) { this.val = val; }
    }

    Node head;

    void insertHead(int val) {
        Node node = new Node(val);           //@h-new
        node.next = head;                    //@h-link
        head = node;                         //@h-set
    }

    void insertTail(int val) {
        Node node = new Node(val);           //@t-new
        if (head == null) { head = node; return; }   //@t-empty
        Node curr = head;
        while (curr.next != null)            //@t-walk
            curr = curr.next;
        curr.next = node;                    //@t-link
    }

    boolean search(int val) {
        for (Node curr = head; curr != null; curr = curr.next) {   //@s-next
            if (curr.val == val) return true;    //@s-compare,s-found
        }
        return false;                        //@s-none
    }

    boolean delete(int val) {
        if (head == null) return false;      //@d-none
        if (head.val == val) {               //@d-head
            head = head.next;                //@d-unlink-head
            return true;
        }
        for (Node prev = head; prev.next != null; prev = prev.next) {   //@d-walk
            if (prev.next.val == val) {      //@d-compare
                prev.next = prev.next.next;  //@d-unlink
                return true;
            }
        }
        return false;
    }

    public static void main(String[] args) {
        SinglyLinkedList ll = new SinglyLinkedList();
        ll.insertTail(10); ll.insertTail(25); ll.insertTail(37);
        ll.insertHead(5);
        ll.delete(25);
        StringBuilder sb = new StringBuilder();
        for (Node c = ll.head; c != null; c = c.next) sb.append(c.val).append(' ');
        System.out.println(sb + "" + ll.search(37));
    }
}`,
  },
  lineNotes: {
    'h-new': 'Allocate a new node for the value.',
    'h-link': 'Link the new node to the current first node BEFORE moving head, so nothing is lost.',
    'h-set': 'The new node is now the first node.',
    't-new': 'Allocate the new node; it will be the last one, so its next is null.',
    't-empty': 'Special case: an empty list — the new node becomes the head.',
    't-walk': 'Follow next pointers until the node whose next is null (the tail).',
    't-link': 'Attach the new node after the old tail.',
    's-compare': 'Compare the current node\'s value with the target.',
    's-found': 'Match found.',
    's-next': 'Move to the next node.',
    's-none': 'Reached null without a match.',
    'd-none': 'Nothing to delete (empty list or value not found).',
    'd-head': 'Check the head separately — it has no previous node.',
    'd-unlink-head': 'Deleting the head just moves the head pointer forward.',
    'd-compare': 'Look one node ahead: is prev.next the node to delete?',
    'd-unlink': 'Skip over the target node by rewiring prev.next.',
    'd-walk': 'Advance prev by one node.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: listMisconceptions },
  practice: (rng) => [
    { id: 'll-mcq-1', type: 'mcq', prompt: 'What is the time complexity of accessing the 50th node of a singly linked list?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'], answer: 2, explanation: 'There is no index formula; you follow 49 next pointers from the head.', hint: 'How do you get from the head to node 50?' },
    { id: 'll-mcq-2', type: 'mcq', prompt: 'To delete a node in a singly linked list, which node do you need a pointer to?', options: ['The node itself only', 'The node before it', 'The tail', 'The head only'], answer: 1, explanation: 'You must change the previous node\'s next pointer to skip the target.', hint: 'Whose pointer changes?' },
    { id: 'll-mcq-3', type: 'mcq', prompt: 'Which operation is O(1) on a singly linked list (with only a head pointer)?', options: ['Insert at tail', 'Search', 'Insert at head', 'Delete the last node'], answer: 2, explanation: 'Insert at head only rewires two pointers. The others must walk the list.', hint: 'Which end do you have direct access to?' },
    traceState({
      id: 'll-trace-1', trace: (i) => traceLinkedListOps(i.initial, i.ops), input: { initial: [7, 3, 9], ops: [{ op: 'insertHead', arg: 1 }, { op: 'delete', arg: 3 }, { op: 'insertTail', arg: 4 }] }, rng,
      randomInput: (r) => { const [a, b, c, x, y] = shuffled(r, Array.from({ length: 20 }, (_, k) => k + 1)); return { initial: [a, b, c], ops: shuffled(r, [{ op: 'insertHead', arg: x }, { op: 'delete', arg: pickOne(r, [a, b, c]) }, { op: 'insertTail', arg: y }]) }; },
      pick: (s) => s.at(-1), select: (s) => listValues(s.state),
      prompt: (i) => `Start with ${i.initial.join(' → ')}. Apply: ${opsLabel(i.ops)}. Type the final list values in order.`,
      explanation: (i) => traceLinkedListOps(i.initial, i.ops).filter((s) => /List: /.test(s.message)).map((s) => s.message.slice(s.message.indexOf('List: ') + 6)).join(' Then ') || 'Apply the operations one at a time.',
      hint: 'Apply the operations one at a time and redraw the list after each.',
    }),
    predictNext({
      id: 'll-next-1', trace: (i) => traceLinkedListOps(i.initial, i.ops), input: { initial: [2, 4, 6], ops: [{ op: 'insertHead', arg: 9 }, { op: 'delete', arg: 6 }] }, rng,
      randomInput: randomListOps,
      inputLabel: (i) => `list ${i.initial.join(' → ')}, then ${opsLabel(i.ops)}`,
      stateLabel: (cur) => `List from the head at this point: ${arrow(listValues(cur.state))}.`,
      pickIndex: beforeLines(['h-link', 'h-set', 's-compare', 'd-compare', 'd-unlink']),
      misconceptions: listMisconceptions,
    }),
    { id: 'll-err-1', type: 'find-error', prompt: 'After insert_head, the list contains only the new node (everything else is lost). Which line is wrong?', code: `def insert_head(self, val):
    node = Node(val)
    self.head = node
    node.next = self.head`, options: ['node = Node(val)', 'self.head = node', 'node.next = self.head', 'The method signature'], answer: 1, explanation: 'Head is overwritten before the old head is saved, so node.next ends up pointing to the node itself. Swap the two assignments.', hint: 'What does self.head refer to on the last line?' },
  ],
};

export const linkedListReversal = {
  topicId: 'linked-lists',
  subtopicId: 'reversal',
  title: 'Linked List Reversal',
  summary: 'Reverse a list in place by turning every next pointer around with three pointers.',
  content: {
    introduction: `To **reverse** a singly linked list in place, walk through it once and make every node point to its **previous** node instead of its next one.

Three pointers are enough:
- **prev** — the already-reversed part (starts as null),
- **curr** — the node being processed,
- **nxt** — saved copy of curr.next, so the rest of the list is not lost.

When curr becomes null, prev is the new head.`,
    motivation: 'Reversal is the classic pointer-manipulation exercise: it tests whether you can change links without losing data. The same pattern appears in reversing sub-lists, checking palindromic lists and reordering problems — and it is one of the most common interview questions.',
    realWorld: ['Reversing a sequence stored as a list without extra memory', 'Palindrome check on a linked list (reverse the second half)', 'Reversing k-groups in network packet or job lists', 'Undo stacks implemented as linked lists'],
    concepts: ['In-place pointer rewiring', 'The prev / curr / next pattern', 'Loop invariant: prev is the head of the reversed part', 'O(1) extra space', 'Recursive alternative uses O(n) stack'],
    howItWorks: ['prev = null, curr = head.', 'While curr is not null:', '   nxt = curr.next  (save the rest of the list)', '   curr.next = prev  (reverse this link)', '   prev = curr; curr = nxt  (advance both)', 'Return prev as the new head.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n)', note: 'Each node is visited once.' },
        { label: 'Extra space (iterative)', value: 'O(1)', note: 'Three pointers.' },
        { label: 'Extra space (recursive)', value: 'O(n)', note: 'One stack frame per node.' },
        { label: 'Links changed', value: 'O(n)', note: 'Exactly n next pointers are rewritten.' },
      ],
      properties: ['In-place', 'Single pass'],
    },
    advantages: ['Linear time and constant extra memory', 'No new nodes are created', 'A reusable pattern for many list problems'],
    limitations: ['Easy to lose the remainder of the list if nxt is not saved first', 'Singly linked lists cannot be traversed backwards without reversing'],
    mistakes: [
      { mistake: 'Setting curr.next = prev before saving curr.next.', fix: 'The rest of the list becomes unreachable. Save nxt = curr.next first.' },
      { mistake: 'Returning head at the end.', fix: 'The old head is now the LAST node. Return prev.' },
      { mistake: 'Initialising prev = head.', fix: 'The old head must point to null after reversal, so prev starts as null.' },
    ],
  },
  visual: {
    fields: [listField('values', 'List values', { minLength: 0, maxLength: 7 })],
    defaults: { values: [1, 2, 3, 4, 5] },
    presets: [
      { label: '1 → 2 → 3 → 4 → 5', input: { values: [1, 2, 3, 4, 5] } },
      { label: 'Single node', input: { values: [42] } },
      { label: 'Two nodes', input: { values: [8, 9] } },
      { label: 'Empty list', input: { values: [] } },
    ],
    random: () => ({ values: randomInts(5, 1, 50) }),
    trace: ({ values }) => traceReverse(values),
    View: LinkedListView,
    legend: [{ mark: 'active', label: 'curr' }, { mark: 'swap', label: 'Link just reversed' }, { mark: 'sorted', label: 'Reversed part' }],
  },
  code: {
    pseudo: `function reverse(head)
  prev ← null; curr ← head          //@init
  while curr ≠ null do              //@loop
    nxt ← curr.next                 //@save-next
    curr.next ← prev                //@reverse-link
    prev ← curr                     //@advance-prev
    curr ← nxt                      //@advance-curr
  return prev                       //@done`,
    python: `class Node:
    def __init__(self, val, next=None):
        self.val = val
        self.next = next


def reverse(head):
    prev, curr = None, head         #@init
    while curr is not None:         #@loop
        nxt = curr.next             #@save-next
        curr.next = prev            #@reverse-link
        prev = curr                 #@advance-prev
        curr = nxt                  #@advance-curr
    return prev                     #@done


head = Node(1, Node(2, Node(3, Node(4, Node(5)))))
head = reverse(head)
out = []
while head:
    out.append(head.val)
    head = head.next
print(out)`,
    cpp: `#include <iostream>
using namespace std;

struct Node {
    int val;
    Node* next;
    Node(int v, Node* n = nullptr) : val(v), next(n) {}
};

Node* reverse(Node* head) {
    Node* prev = nullptr; Node* curr = head;   //@init
    while (curr != nullptr) {                  //@loop
        Node* nxt = curr->next;                //@save-next
        curr->next = prev;                     //@reverse-link
        prev = curr;                           //@advance-prev
        curr = nxt;                            //@advance-curr
    }
    return prev;                               //@done
}

int main() {
    Node* head = new Node(1, new Node(2, new Node(3, new Node(4, new Node(5)))));
    head = reverse(head);
    while (head) { cout << head->val << " "; Node* n = head->next; delete head; head = n; }
    cout << endl;
}`,
    java: `public class ReverseList {
    static class Node {
        int val;
        Node next;
        Node(int val, Node next) { this.val = val; this.next = next; }
    }

    static Node reverse(Node head) {
        Node prev = null, curr = head;         //@init
        while (curr != null) {                 //@loop
            Node nxt = curr.next;              //@save-next
            curr.next = prev;                  //@reverse-link
            prev = curr;                       //@advance-prev
            curr = nxt;                        //@advance-curr
        }
        return prev;                           //@done
    }

    public static void main(String[] args) {
        Node head = new Node(1, new Node(2, new Node(3, new Node(4, new Node(5, null)))));
        StringBuilder sb = new StringBuilder();
        for (Node c = reverse(head); c != null; c = c.next) sb.append(c.val).append(' ');
        System.out.println(sb.toString().trim());
    }
}`,
  },
  lineNotes: {
    init: 'Nothing is reversed yet (prev = null); start at the head.',
    loop: 'Keep going while there are nodes left to process.',
    'save-next': 'Remember the rest of the list before we overwrite curr.next.',
    'reverse-link': 'Turn this node\'s pointer around so it points backwards.',
    'advance-prev': 'The current node is now the head of the reversed part.',
    'advance-curr': 'Move on to the saved next node.',
    done: 'prev is the old tail — the head of the reversed list.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: reverseMisconceptions },
  practice: (rng) => [
    { id: 'rev-mcq-1', type: 'mcq', prompt: 'Why must nxt = curr.next be saved before curr.next = prev?', options: ['For speed', 'Otherwise the rest of the list becomes unreachable', 'Because prev might be null', 'It does not matter'], answer: 1, explanation: 'After curr.next = prev, the only reference to the remaining nodes is gone unless we saved it.', hint: 'What does curr.next point to after the reversal line?' },
    { id: 'rev-mcq-2', type: 'mcq', prompt: 'After the loop finishes, which pointer is the new head?', options: ['head', 'curr', 'prev', 'nxt'], answer: 2, explanation: 'curr is null; prev points to the last node processed, which is the old tail.', hint: 'curr is null when the loop ends.' },
    { id: 'rev-mcq-3', type: 'mcq', prompt: 'What is the extra space used by the iterative reversal?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'], answer: 0, explanation: 'Only three pointer variables, no matter how long the list is.', hint: 'Does it allocate anything per node?' },
    traceState({
      id: 'rev-trace-1', trace: (i) => traceReverse(i.values), input: { values: [4, 8, 15, 16] }, rng,
      randomInput: (r) => ({ values: randomDistinct(randInt(r, 4, 5), 1, 30, r) }),
      pick: (s) => s.at(-1), select: (s) => listValues(s.state),
      prompt: (i) => `Reverse ${i.values.join(' → ')}. Type the values of the reversed list from the new head.`,
      explanation: (i) => `The reversed list is ${[...i.values].reverse().join(' → ')}.`,
      hint: 'Every arrow turns around, so the old tail becomes the new head.',
    }),
    predictNext({
      id: 'rev-next-1', trace: (i) => traceReverse(i.values), input: { values: [6, 7, 8] }, rng,
      randomInput: (r) => ({ values: randomDistinct(randInt(r, 3, 4), 1, 30, r) }),
      inputLabel: (i) => i.values.join(' → '),
      stateLabel: (cur) => `prev = ${cur.vars.prev ?? 'null'}, curr = ${cur.vars.curr ?? 'null'}, nxt = ${cur.vars.nxt ?? 'null'}.`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 0 && ['save-next', 'reverse-link', 'advance-prev', 'advance-curr'].includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: reverseMisconceptions,
    }),
    { id: 'rev-err-1', type: 'find-error', prompt: 'This reversal returns a list with only one node. Which line is the bug?', code: `def reverse(head):
    prev, curr = None, head
    while curr is not None:
        nxt = curr.next
        curr.next = prev
        prev = curr
        curr = nxt
    return head`, options: ['prev, curr = None, head', 'nxt = curr.next', 'curr.next = prev', 'return head'], answer: 3, explanation: 'The old head is now the tail (its next is null). The new head is prev.', hint: 'Where is the original head after reversing?' },
  ],
};

export default [singlyLinkedList, linkedListReversal];
