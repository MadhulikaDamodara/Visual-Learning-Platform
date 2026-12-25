import { skipLevel, tracePersistentSeg, traceRope, traceSkipList, traceSplay, traceTreap } from '../algorithms/advancedDs';
import { BstView, DPView, TreeView } from '../engine/views/StructureViews';
import { intField, listField, pairsField, textField } from '../engine/fields';
import { messageShape, pickOne, predictNext, randInt, traceState } from '../practice/generators';

const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const realWording = (steps, out, next) => { const shapes = new Set(steps.map((x) => messageShape(x.message))); return out.filter((m) => m && m !== next.message && shapes.has(messageShape(m))); };
const distinct = (r, n, lo, hi) => { const s = new Set(); for (let k = 0; k < 500 && s.size < n; k++) s.add(randInt(r, lo, hi)); return [...s]; };

// ── Treap ───────────────────────────────────────────────────────────────────
const TREAP_SAMPLE = [[50, 30], [30, 60], [70, 20], [20, 40], [40, 90], [60, 70]];
function treapMisconceptions({ next, steps }) {
  if (next.line !== 'rotate') return [];
  const { key, down, dir } = next.vars;
  const other = dir === 'left' ? 'right' : 'left';
  return realWording(steps, [next.message.replace(`rotate ${dir} at ${down}.`, `rotate ${other} at ${down}.`), next.message.replace(`rotate ${dir} at ${down}.`, `rotate ${dir} at ${key}.`)], next);   // wrong direction · rotates at the child
}

export const treap = {
  topicId: 'advanced-ds',
  subtopicId: 'treap',
  title: 'Treap (Tree + Heap with Random Priorities)',
  summary: 'Each key gets a random priority; the tree is a BST on keys and a max-heap on priorities. Insert as in a BST, then rotate the new node up while its priority beats its parent — expected height O(log n).',
  content: {
    introduction: `A plain BST built from sorted keys degenerates into a list. AVL and red-black trees fix this with careful balance rules. A **treap** uses **randomness** instead:

- every key gets a **random priority**;
- the tree is a **BST by key** and a **max-heap by priority** (a parent’s priority is larger than its children’s).

For given keys and priorities there is **exactly one** such tree: the BST you would get by inserting the keys in **decreasing priority order**. With random priorities that order is a random permutation, so the treap has the shape of a **random BST**: expected height **O(log n)**, whatever order the keys actually arrive in.

**Insert:** put the key in a new leaf, as in a BST; then, while its priority is larger than its parent’s, **rotate** it up (right rotation if it is a left child, left rotation if it is a right child). Rotations keep the BST order and fix the heap order. (In this lesson you choose the priorities so the steps are reproducible.)`,
    motivation: 'Treaps are short, fast balanced BSTs. With split and merge operations they become an all-round tool for sequences (implicit treaps) used heavily in competitive programming.',
    realWorld: ['Ordered sets and maps with expected O(log n) operations', 'Implicit treaps for sequences: insert/delete/reverse ranges', 'Randomised search trees in libraries and databases', 'Persistent data structures (easy to copy paths)', 'Load-balanced indexes'],
    concepts: ['BST order on keys', 'Heap order on priorities', 'Uniqueness: insert in decreasing priority order', 'Rotations preserve in-order', 'Expected height O(log n)', 'Split and merge'],
    howItWorks: ['Insert the key as a new leaf following BST order.', 'While the node’s priority exceeds its parent’s: rotate it up (right if it is a left child, left otherwise).', 'Stop at the root or when the parent has the larger priority.'],
    complexity: {
      rows: [
        { label: 'Insert / search / delete', value: 'O(log n) expected', note: 'Random priorities.' },
        { label: 'Worst case', value: 'O(n)', note: 'Only with unlucky (or chosen) priorities.' },
        { label: 'Expected rotations per insert', value: '< 2', note: '' },
        { label: 'Space', value: 'O(n)', note: 'One priority per node.' },
      ],
      properties: ['Shape equals inserting by decreasing priority (tested on 300 random inputs)', 'In-order is always sorted'],
    },
    advantages: ['Much simpler than AVL or red-black trees', 'Split/merge make range operations easy', 'Good expected performance'],
    limitations: ['Guarantees only in expectation', 'Needs a random-number source', 'Slightly slower constants than array-based structures'],
    mistakes: [
      { mistake: 'Rotating in the wrong direction.', fix: 'A left child rises with a RIGHT rotation at its parent; a right child with a LEFT rotation.' },
      { mistake: 'Rotating at the new node instead of its parent.', fix: 'The rotation pivots around the parent so the child moves up.' },
      { mistake: 'Choosing priorities from the keys.', fix: 'Priorities must be independent of the keys (random), or the tree can degenerate.' },
    ],
  },
  visual: {
    fields: [pairsField('items', 'Keys with priorities (key:priority)', { minLength: 1, maxLength: 9, min: 1, max: 99, label: 'Items' }, 'Distinct keys; higher priority = closer to the root')],
    defaults: { items: TREAP_SAMPLE },
    presets: [
      { label: 'Six keys', input: { items: TREAP_SAMPLE } },
      { label: 'Sorted keys stay balanced', input: { items: [[10, 40], [20, 80], [30, 20], [40, 90], [50, 10], [60, 50], [70, 30]] } },
      { label: 'Priorities in key order: a path', input: { items: [[10, 10], [20, 20], [30, 30], [40, 40]] } },
    ],
    random: () => { const keys = distinct(Math.random, 7, 1, 60); const pr = distinct(Math.random, 7, 1, 99); return { items: keys.map((k, i) => [k, pr[i]]) }; },
    validate: ({ items }) => (new Set(items.map(([k]) => k)).size !== items.length ? 'Keys must be distinct.' : null),
    trace: ({ items }) => traceTreap(items),
    View: BstView,
    legend: [{ mark: 'found', label: 'Inserted key' }, { mark: 'compare', label: 'Rotated down' }],
  },
  code: {
    pseudo: `root ← empty                                          //@init
insert(key, pri): add a leaf by BST order             //@insert
  while pri > parent.pri: rotate the node above its parent   //@rotate
return the in-order keys                              //@done`,
    python: `class Node:
    def __init__(self, key, pri):
        self.key, self.pri, self.left, self.right = key, pri, None, None


def insert(x, key, pri):
    if x is None:
        return Node(key, pri)                          #@insert
    if key < x.key:
        x.left = insert(x.left, key, pri)
        if x.left.pri > x.pri:
            y = x.left                                 #@rotate
            x.left, y.right = y.right, x
            return y
    else:
        x.right = insert(x.right, key, pri)
        if x.right.pri > x.pri:
            y = x.right
            x.right, y.left = y.left, x
            return y
    return x


def inorder(x):
    return inorder(x.left) + [x.key] + inorder(x.right) if x else []


root = None                                            #@init
for k, p in [(50, 30), (30, 60), (70, 20), (20, 40), (40, 90), (60, 70)]:
    root = insert(root, k, p)
print(root.key, inorder(root))                         #@done`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

struct Node { int key, pri; Node *left = nullptr, *right = nullptr; Node(int k, int p) : key(k), pri(p) {} };

Node* insert(Node* x, int key, int pri) {
    if (!x) return new Node(key, pri);                                 //@insert
    if (key < x->key) {
        x->left = insert(x->left, key, pri);
        if (x->left->pri > x->pri) { Node* y = x->left; x->left = y->right; y->right = x; return y; }   //@rotate
    } else {
        x->right = insert(x->right, key, pri);
        if (x->right->pri > x->pri) { Node* y = x->right; x->right = y->left; y->left = x; return y; }
    }
    return x;
}
void inorder(Node* x) { if (!x) return; inorder(x->left); cout << " " << x->key; inorder(x->right); }

int main() {
    Node* root = nullptr;                                              //@init
    int items[][2] = {{50, 30}, {30, 60}, {70, 20}, {20, 40}, {40, 90}, {60, 70}};
    for (auto& it : items) root = insert(root, it[0], it[1]);
    cout << root->key << " |"; inorder(root); cout << endl;            //@done
}`,
    java: `import java.util.*;

public class Treap {
    static class Node { int key, pri; Node left, right; Node(int k, int p) { key = k; pri = p; } }

    static Node insert(Node x, int key, int pri) {
        if (x == null) return new Node(key, pri);                            //@insert
        if (key < x.key) {
            x.left = insert(x.left, key, pri);
            if (x.left.pri > x.pri) { Node y = x.left; x.left = y.right; y.right = x; return y; }   //@rotate
        } else {
            x.right = insert(x.right, key, pri);
            if (x.right.pri > x.pri) { Node y = x.right; x.right = y.left; y.left = x; return y; }
        }
        return x;
    }
    static void inorder(Node x, List<Integer> out) { if (x == null) return; inorder(x.left, out); out.add(x.key); inorder(x.right, out); }

    public static void main(String[] args) {
        Node root = null;                                                    //@init
        int[][] items = {{50, 30}, {30, 60}, {70, 20}, {20, 40}, {40, 90}, {60, 70}};
        for (int[] it : items) root = insert(root, it[0], it[1]);
        List<Integer> out = new ArrayList<>(); inorder(root, out);
        System.out.println(root.key + " " + out);                            //@done
    }
}`,
  },
  lineNotes: {
    init: 'An empty treap.',
    insert: 'Ordinary BST insertion: the new key becomes a leaf.',
    rotate: 'Heap order is broken: rotate the child above its parent (BST order is preserved).',
    done: 'BST by keys, heap by priorities — the unique treap for these pairs.',
  },
  predict: { misconceptions: treapMisconceptions },
  practice: (rng) => [
    { id: 'treap-mcq-1', type: 'mcq', prompt: 'A new key ends up as the LEFT child of a parent with a smaller priority. Which rotation fixes the heap order?', options: ['Left rotation at the parent', 'Right rotation at the parent', 'Right rotation at the new node', 'No rotation'], answer: 1, explanation: 'A left child rises with a right rotation around its parent.', hint: 'The child moves up on its own side.' },
    { id: 'treap-mcq-2', type: 'mcq', prompt: 'Why is a treap’s expected height O(log n)?', options: ['Rotations always balance it perfectly', 'Its shape equals a BST built in random (priority) order', 'Because priorities are sorted', 'It is a heap'], answer: 1, explanation: 'The treap equals inserting by decreasing priority; random priorities give a random BST.', hint: 'Uniqueness of the treap.' },
    { id: 'treap-mcq-3', type: 'mcq', prompt: 'Root of the default treap (50:30, 30:60, 70:20, 20:40, 40:90, 60:70)?', options: ['50', '30', '40', '60'], answer: 2, explanation: 'The root has the highest priority: 40 (priority 90).', hint: 'Heap order: the maximum priority is at the top.', check: () => traceTreap(TREAP_SAMPLE).at(-1).vars.root === 40 },
    traceState({
      id: 'treap-trace-1', trace: (i) => traceTreap(i.items), input: { items: [[5, 10], [3, 50], [8, 30], [1, 20]] }, rng,
      randomInput: (r) => { const k = distinct(r, 5, 1, 30); const p = distinct(r, 5, 1, 99); return { items: k.map((x, i) => [x, p[i]]) }; },
      pick: (s) => s.at(-1), select: (s) => [s.vars.root, s.vars.height],
      prompt: (i) => `Insert key:priority pairs ${i.items.map(([k, p]) => `${k}:${p}`).join(', ')} into a treap (max-heap on priority). Type the root key, then the height (nodes on the longest root-to-leaf path).`,
      explanation: (i) => { const v = traceTreap(i.items).at(-1).vars; return `Root ${v.root}, height ${v.height}.`; },
      hint: 'Shortcut: insert the keys into a plain BST in decreasing priority order.',
    }),
    predictNext({
      id: 'treap-next-1', trace: (i) => traceTreap(i.items), input: { items: TREAP_SAMPLE }, rng,
      randomInput: (r) => { const k = distinct(r, 7, 1, 60); const p = distinct(r, 7, 1, 99); return { items: k.map((x, i) => [x, p[i]]) }; },
      inputLabel: (i) => `insert ${i.items.map(([k, p]) => `${k}:${p}`).join(', ')}`,
      pickIndex: after(['rotate'], 1),
      misconceptions: treapMisconceptions,
    }),
    { id: 'treap-err-1', type: 'find-error', prompt: 'This treap keeps BST order but not heap order. Which line is wrong?', code: `x.left = insert(x.left, key, pri)
if x.left.pri < x.pri:
    y = x.left
    x.left, y.right = y.right, x
    return y`, options: ['x.left = insert(x.left, key, pri)', 'if x.left.pri < x.pri:  (comparison reversed)', 'x.left, y.right = y.right, x', 'return y'], answer: 1, explanation: 'Rotate when the CHILD has the larger priority (max-heap).', hint: 'Which priority should win?' },
  ],
};

// ── Splay tree ──────────────────────────────────────────────────────────────
const SPLAY_SAMPLE = { keys: [10, 20, 30, 40, 50, 60, 70], accesses: [70, 30, 30, 55] };
function splayMisconceptions({ next, steps, cur }) {
  if (next.line !== 'splay' || !next.vars.found) return [];
  const prevHeight = cur.vars.height ?? null;
  const r = next.vars.rotations;
  const rot = (x) => next.message.replace(/: \d+ rotations? bring/, `: ${x} rotation${x === 1 ? '' : 's'} bring`);
  const out = [r > 0 ? rot(r - 1) : null, rot(r + 1)];   // off by one either way
  if (prevHeight !== null) out.push(next.message.replace(/Height now \d+\.$/, `Height now ${prevHeight}.`));   // thinks splaying does not change the shape
  return realWording(steps, out, next);
}

export const splayTree = {
  topicId: 'advanced-ds',
  subtopicId: 'splay-tree',
  title: 'Splay Tree (Self-Adjusting BST)',
  summary: 'Every access rotates the accessed key to the root with zig, zig-zig and zig-zag steps. No balance information is stored, yet any sequence of m accesses costs O(m log n) — and recently used keys become cheap.',
  content: {
    introduction: `A **splay tree** is a BST that **reorganises itself on every access**: the accessed key is **splayed** — rotated all the way to the root.

Splaying uses three cases, looking at the node x, its parent p and grandparent g:

- **zig:** p is the root — one rotation;
- **zig-zig:** x and p are both left (or both right) children — rotate **p** first, then **x**;
- **zig-zag:** x is a right child of a left child (or vice versa) — rotate **x** twice.

The zig-zig order (rotate the grandparent first) is the crucial difference from naive "move to root": it roughly **halves the depth** of every node on the access path. The tree stores **no heights or colours**, yet the **amortised cost per access is O(log n)** (proved with a potential function). Frequently accessed keys stay near the root, giving the "working-set" property.

This lesson builds the tree by plain BST insertion (so it may start badly unbalanced) and then performs the accesses.`,
    motivation: 'Splay trees show the power of amortised analysis: no single operation is guaranteed fast, but sequences are. They power caches, link-cut trees and some memory allocators.',
    realWorld: ['Caches and memory allocators (recently used items near the root)', 'Link-cut trees for dynamic trees', 'Implementations of ropes and sequences', 'Network routers (temporal locality)', 'Data compression (move-to-front variants)'],
    concepts: ['Splaying to the root', 'zig, zig-zig, zig-zag', 'Amortised O(log n)', 'Potential-function analysis', 'Working-set / locality', 'No stored balance information'],
    howItWorks: ['Search for the key as in a BST.', 'Repeat until it is the root: zig if the parent is the root; zig-zig (grandparent rotation first) on a straight line; zig-zag on a bent line.', 'If the key is absent, splay the last node reached.'],
    complexity: {
      rows: [
        { label: 'Access (amortised)', value: 'O(log n)', note: 'Any sequence of m accesses: O(m log n + n log n).' },
        { label: 'Single access (worst)', value: 'O(n)', note: 'A deep key in a degenerate tree.' },
        { label: 'Rotations', value: '= depth of the key', note: 'Checked by the complexity strip as ≤ m · n.' },
        { label: 'Space', value: 'O(n)', note: 'No balance fields.' },
      ],
      properties: ['BST order preserved and accessed key at the root after every access (tested)', 'Repeated accesses are O(1)'],
    },
    advantages: ['No balance data to maintain', 'Adapts to access patterns', 'Simple split/merge'],
    limitations: ['Individual operations can be slow', 'Reads modify the tree (bad for concurrency)', 'Higher constants than array-based structures'],
    mistakes: [
      { mistake: 'Using single rotations all the way up (naive move-to-root).', fix: 'Zig-zig must rotate the grandparent first, otherwise the amortised bound fails.' },
      { mistake: 'Not splaying on unsuccessful searches.', fix: 'Splay the last node reached, or bad sequences stay slow.' },
      { mistake: 'Expecting O(log n) for every single access.', fix: 'The guarantee is amortised over sequences.' },
    ],
  },
  visual: {
    fields: [listField('keys', 'Keys inserted (plain BST)', { minLength: 1, maxLength: 10, min: 1, max: 99 }), listField('accesses', 'Accesses', { minLength: 1, maxLength: 6, min: 1, max: 99 })],
    defaults: SPLAY_SAMPLE,
    presets: [
      { label: 'Sorted inserts, then deep accesses', input: SPLAY_SAMPLE },
      { label: 'Zig-zag shape', input: { keys: [50, 20, 40, 30, 35], accesses: [35, 20] } },
      { label: 'Repeated access is free', input: { keys: [40, 20, 60, 10, 30, 50, 70], accesses: [10, 10, 10] } },
    ],
    random: () => ({ keys: distinct(Math.random, 8, 1, 60), accesses: Array.from({ length: 3 }, () => 1 + Math.floor(Math.random() * 60)) }),
    validate: ({ keys }) => (new Set(keys).size !== keys.length ? 'Keys must be distinct.' : null),
    trace: ({ keys, accesses }) => traceSplay(keys, accesses),
    View: BstView,
    legend: [{ mark: 'found', label: 'Root after splaying' }],
  },
  code: {
    pseudo: `build a BST by plain insertion                        //@init
access(k): splay k to the root with zig / zig-zig / zig-zag   //@splay
                                                      //@done`,
    python: `class Node:
    def __init__(self, key):
        self.key, self.left, self.right = key, None, None


def rot_right(x):
    y = x.left
    x.left, y.right = y.right, x
    return y


def rot_left(x):
    y = x.right
    x.right, y.left = y.left, x
    return y


def splay(x, key):
    if x is None or x.key == key:
        return x
    if key < x.key:
        if x.left is None:
            return x
        if key < x.left.key:                           # zig-zig
            x.left.left = splay(x.left.left, key)
            x = rot_right(x)
        elif key > x.left.key:                         # zig-zag
            x.left.right = splay(x.left.right, key)
            if x.left.right:
                x.left = rot_left(x.left)
        return rot_right(x) if x.left else x
    if x.right is None:
        return x
    if key > x.right.key:
        x.right.right = splay(x.right.right, key)
        x = rot_left(x)
    elif key < x.right.key:
        x.right.left = splay(x.right.left, key)
        if x.right.left:
            x.right = rot_right(x.right)
    return rot_left(x) if x.right else x


def insert(x, key):
    if x is None:
        return Node(key)
    if key < x.key:
        x.left = insert(x.left, key)
    else:
        x.right = insert(x.right, key)
    return x


def height(x):
    return 1 + max(height(x.left), height(x.right)) if x else 0


root = None
for k in [10, 20, 30, 40, 50, 60, 70]:
    root = insert(root, k)                             #@init
for k in [70, 30, 30, 55]:
    root = splay(root, k)                              #@splay
print(root.key, height(root))                          #@done`,
    cpp: `#include <algorithm>
#include <iostream>
using namespace std;

struct Node { int key; Node *left = nullptr, *right = nullptr; Node(int k) : key(k) {} };
Node* rotR(Node* x) { Node* y = x->left; x->left = y->right; y->right = x; return y; }
Node* rotL(Node* x) { Node* y = x->right; x->right = y->left; y->left = x; return y; }

Node* splay(Node* x, int key) {
    if (!x || x->key == key) return x;
    if (key < x->key) {
        if (!x->left) return x;
        if (key < x->left->key) { x->left->left = splay(x->left->left, key); x = rotR(x); }
        else if (key > x->left->key) { x->left->right = splay(x->left->right, key); if (x->left->right) x->left = rotL(x->left); }
        return x->left ? rotR(x) : x;
    }
    if (!x->right) return x;
    if (key > x->right->key) { x->right->right = splay(x->right->right, key); x = rotL(x); }
    else if (key < x->right->key) { x->right->left = splay(x->right->left, key); if (x->right->left) x->right = rotR(x->right); }
    return x->right ? rotL(x) : x;
}
Node* insert(Node* x, int key) { if (!x) return new Node(key); if (key < x->key) x->left = insert(x->left, key); else x->right = insert(x->right, key); return x; }
int height(Node* x) { return x ? 1 + max(height(x->left), height(x->right)) : 0; }

int main() {
    Node* root = nullptr;
    for (int k : {10, 20, 30, 40, 50, 60, 70}) root = insert(root, k);   //@init
    for (int k : {70, 30, 30, 55}) root = splay(root, k);                //@splay
    cout << root->key << " " << height(root) << endl;                  //@done
}`,
    java: `public class SplayTree {
    static class Node { int key; Node left, right; Node(int k) { key = k; } }
    static Node rotR(Node x) { Node y = x.left; x.left = y.right; y.right = x; return y; }
    static Node rotL(Node x) { Node y = x.right; x.right = y.left; y.left = x; return y; }

    static Node splay(Node x, int key) {
        if (x == null || x.key == key) return x;
        if (key < x.key) {
            if (x.left == null) return x;
            if (key < x.left.key) { x.left.left = splay(x.left.left, key); x = rotR(x); }
            else if (key > x.left.key) { x.left.right = splay(x.left.right, key); if (x.left.right != null) x.left = rotL(x.left); }
            return x.left != null ? rotR(x) : x;
        }
        if (x.right == null) return x;
        if (key > x.right.key) { x.right.right = splay(x.right.right, key); x = rotL(x); }
        else if (key < x.right.key) { x.right.left = splay(x.right.left, key); if (x.right.left != null) x.right = rotR(x.right); }
        return x.right != null ? rotL(x) : x;
    }
    static Node insert(Node x, int key) { if (x == null) return new Node(key); if (key < x.key) x.left = insert(x.left, key); else x.right = insert(x.right, key); return x; }
    static int height(Node x) { return x == null ? 0 : 1 + Math.max(height(x.left), height(x.right)); }

    public static void main(String[] args) {
        Node root = null;
        for (int k : new int[] {10, 20, 30, 40, 50, 60, 70}) root = insert(root, k);   //@init
        for (int k : new int[] {70, 30, 30, 55}) root = splay(root, k);              //@splay
        System.out.println(root.key + " " + height(root));                   //@done
    }
}`,
  },
  lineNotes: {
    init: 'Inserted without balancing — possibly a long path.',
    splay: 'Rotate the key (or the last node on its search path) up to the root; zig-zig rotates the grandparent first.',
    done: 'Total work is O((m + n) log n) for m accesses.',
  },
  predict: { misconceptions: splayMisconceptions },
  practice: (rng) => [
    { id: 'splay-mcq-1', type: 'mcq', prompt: 'x and its parent are both left children. Splaying x performs…', options: ['zig', 'zig-zig: rotate the grandparent first, then the parent', 'zig-zag', 'nothing'], answer: 1, explanation: 'A straight line uses zig-zig; rotating the grandparent first is what makes splaying efficient.', hint: 'Straight vs bent path.' },
    { id: 'splay-mcq-2', type: 'mcq', prompt: 'What is guaranteed about splay tree accesses?', options: ['Every access is O(log n)', 'Any sequence of m accesses costs O((m + n) log n) in total', 'Every access is O(1)', 'Nothing'], answer: 1, explanation: 'The bound is amortised; one access can be O(n).', hint: 'Amortised analysis.' },
    { id: 'splay-mcq-3', type: 'mcq', prompt: 'Sorted keys 10 … 70 inserted plainly, then access 70, 30, 30, 55. Which key is the root at the end?', options: ['30', '50', '55', '60'], answer: 1, explanation: '55 is not in the tree; the last key on its search path is splayed instead — here 50.', hint: 'An unsuccessful search splays the last node reached.', check: () => traceSplay(SPLAY_SAMPLE.keys, SPLAY_SAMPLE.accesses).at(-1).vars.root === 50 },
    traceState({
      id: 'splay-trace-1', trace: (i) => traceSplay(i.keys, i.accesses), input: { keys: [40, 20, 60, 10, 30], accesses: [30] }, rng,
      randomInput: (r) => { const keys = distinct(r, 6, 1, 40); return { keys, accesses: [keys[randInt(r, 0, 5)]] }; },
      pick: (s) => s.find((x) => x.line === 'splay'), select: (s) => [s.vars.rotations, s.vars.height],
      prompt: (i) => `Build a BST by inserting ${i.keys.join(', ')} in order (no balancing). Then splay ${i.accesses[0]}. How many rotations are performed, and what is the height afterwards?`,
      explanation: (i) => { const s = traceSplay(i.keys, i.accesses).find((x) => x.line === 'splay'); return `${s.vars.rotations} rotation(s) (= its depth), height ${s.vars.height}.`; },
      hint: 'Each level of depth costs one rotation.',
    }),
    predictNext({
      id: 'splay-next-1', trace: (i) => traceSplay(i.keys, i.accesses), input: SPLAY_SAMPLE, rng,
      randomInput: (r) => { const keys = distinct(r, 8, 1, 60); return { keys, accesses: Array.from({ length: 4 }, () => keys[randInt(r, 0, 7)]) }; },
      inputLabel: (i) => `insert ${i.keys.join(', ')}; access ${i.accesses.join(', ')}`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k >= 1 && steps[k + 1]?.line === 'splay' && steps[k + 1].vars.found && steps[k + 1].vars.rotations > 0 ? k : -1)).filter((k) => k >= 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: splayMisconceptions,
    }),
    { id: 'splay-err-1', type: 'find-error', prompt: 'This "splay" loses the amortised bound on sorted inserts. Which line is wrong?', code: `while x is not root:
    rotate(x)          # always a single rotation at x's parent`, options: ['while x is not root:', 'rotate(x)  (no zig-zig: the grandparent is never rotated first)', 'Both lines', 'Nothing'], answer: 1, explanation: 'Move-to-root by single rotations can cost Θ(n) per access forever; zig-zig fixes it.', hint: 'What makes splaying different from move-to-root?' },
  ],
};

// ── Persistent segment tree ─────────────────────────────────────────────────
const PST_SAMPLE = { arr: [3, 1, 4, 1, 5, 9, 2, 6], updates: [[2, 7], [5, 0], [2, 1]], ver: 1, l: 1, r: 5 };
function pstMisconceptions({ cur, next, steps, input }) {
  if (next.line !== 'update') return [];
  const full = 2 * input.arr.length - 1;
  const out = [next.message.replace(/Copy only the \d+ nodes/, `Copy only the ${full} nodes`), next.message.replace(/Copy only the \d+ nodes/, 'Copy only the 1 nodes')];   // copies everything · copies only the leaf
  if (cur.vars.total !== undefined) out.push(next.message.replace(/Total sum -?\d+\.$/, `Total sum ${cur.vars.total}.`));   // forgets to update the sums on the path
  return realWording(steps, out, next);
}

export const persistentSegTree = {
  topicId: 'advanced-ds',
  subtopicId: 'persistent-seg-tree',
  title: 'Persistent Segment Tree (Path Copying)',
  summary: 'An update copies only the O(log n) nodes on the root-to-leaf path and shares the rest, so every old version stays queryable — n + u·log n memory instead of u full copies.',
  content: {
    introduction: `A **persistent** data structure keeps **every previous version** after updates. Copying the whole segment tree (see *Segment Tree*) for each update costs O(n) time and memory per version.

**Path copying:** a point update changes only the nodes on the path from the root to one leaf — about **log₂ n + 1** nodes. So create **new copies of just those nodes**; each new node points to the **unchanged children of the old version** wherever the update did not go. The new root is the handle of the new version; the old root still describes the old version perfectly, because nothing it reaches was modified.

Queries on any version run exactly like ordinary segment-tree queries from that version’s root: **O(log n)**. Memory after u updates is **O(n + u log n)**.

Classic application: the **k-th smallest number in a range** — build version i by inserting a[i] into a segment tree over values; then version r minus version l − 1 is a tree of the values in a[l..r].`,
    motivation: 'Persistence lets you query history (undo, time travel, versioned databases) and solves offline range problems elegantly. Path copying is the general recipe for making tree structures persistent.',
    realWorld: ['Versioned databases and file systems (copy-on-write B-trees)', 'Undo history in editors', 'Functional programming languages (immutable trees)', 'k-th smallest in a range queries', 'Git’s object model shares unchanged trees in the same way'],
    concepts: ['Persistence (all versions available)', 'Path copying', 'Structural sharing', 'Version roots', 'O(log n) new nodes per update', 'Immutable data'],
    howItWorks: ['Build version 0 normally.', 'Update: recursively copy the node on the path; reuse the other child of every copied node; recompute sums of the copies.', 'Store the new root as the next version.', 'Query any version from its root as usual.'],
    complexity: {
      rows: [
        { label: 'Update', value: 'O(log n) time and nodes', note: 'New nodes ≤ ⌈log₂ n⌉ + 1 (tested).' },
        { label: 'Query (any version)', value: 'O(log n)', note: '' },
        { label: 'Memory', value: 'O(n + u log n)', note: 'Instead of O(u · n) for full copies.' },
      ],
      properties: ['Every version answers like a separately copied array (tested on 300 random cases)', 'Old versions are never modified'],
    },
    advantages: ['All versions queryable', 'Small memory overhead', 'Simple extension of the segment tree'],
    limitations: ['More memory and pointer chasing than an ordinary segment tree', 'Range updates need lazy persistence (more complex)', 'Garbage collection of old versions is non-trivial'],
    mistakes: [
      { mistake: 'Modifying old nodes in place.', fix: 'Always create new nodes on the path; old versions must stay unchanged.' },
      { mistake: 'Copying the whole tree per update.', fix: 'Only the root-to-leaf path changes.' },
      { mistake: 'Forgetting to recompute sums in the copied nodes.', fix: 'Each copy’s value is recomputed from its (new or shared) children.' },
    ],
  },
  visual: {
    fields: [listField('arr', 'Initial array', { minLength: 1, maxLength: 8, min: -9, max: 20 }), pairsField('updates', 'Updates (index:value)', { minLength: 1, maxLength: 4, min: -9, max: 20, label: 'Updates' }), intField('ver', 'Query version', { min: 0, max: 4 }), intField('l', 'Query from', { min: 0, max: 7 }), intField('r', 'Query to', { min: 0, max: 7 })],
    defaults: PST_SAMPLE,
    presets: [
      { label: 'Three updates, query version 1', input: PST_SAMPLE },
      { label: 'Query the original version', input: { ...PST_SAMPLE, ver: 0, l: 0, r: 7 } },
      { label: 'Four elements', input: { arr: [5, 5, 5, 5], updates: [[0, 1], [3, 9]], ver: 2, l: 0, r: 3 } },
    ],
    random: () => { const n = 6; return { arr: Array.from({ length: n }, () => Math.floor(Math.random() * 10)), updates: Array.from({ length: 3 }, () => [Math.floor(Math.random() * n), Math.floor(Math.random() * 10)]), ver: Math.floor(Math.random() * 4), l: 1, r: 4 }; },
    validate: ({ arr, updates, ver, l, r }) => (updates.some(([i]) => i < 0 || i >= arr.length) ? `Update indices must be 0 … ${arr.length - 1}.` : ver > updates.length ? `There are only versions 0 … ${updates.length}.` : l > r || r >= arr.length ? 'The query range must satisfy 0 ≤ from ≤ to < n.' : null),
    trace: ({ arr, updates, ver, l, r }) => tracePersistentSeg(arr, updates, [ver, l, r]),
    View: TreeView,
    legend: [{ mark: 'found', label: 'New node in this version' }, { mark: 'active', label: 'Node used by the query' }],
  },
  code: {
    pseudo: `root[0] ← build(a)                                    //@build
update(node, i, v): copy node; recurse into the side containing i; share the other   //@update
query(root[ver], l, r) as in a segment tree           //@query
                                                      //@done`,
    python: `class Node:
    __slots__ = ("s", "l", "r")

    def __init__(self, s, l=None, r=None):
        self.s, self.l, self.r = s, l, r


def build(a, lo, hi):
    if lo == hi:
        return Node(a[lo])
    m = (lo + hi) // 2
    l, r = build(a, lo, m), build(a, m + 1, hi)
    return Node(l.s + r.s, l, r)


def update(x, lo, hi, i, v):
    if lo == hi:
        return Node(v)
    m = (lo + hi) // 2
    if i <= m:
        l, r = update(x.l, lo, m, i, v), x.r            #@update
    else:
        l, r = x.l, update(x.r, m + 1, hi, i, v)
    return Node(l.s + r.s, l, r)


def query(x, lo, hi, l, r):
    if r < lo or hi < l:
        return 0
    if l <= lo and hi <= r:
        return x.s
    m = (lo + hi) // 2
    return query(x.l, lo, m, l, r) + query(x.r, m + 1, hi, l, r)


a = [3, 1, 4, 1, 5, 9, 2, 6]
roots = [build(a, 0, len(a) - 1)]                      #@build
for i, v in [(2, 7), (5, 0), (2, 1)]:
    roots.append(update(roots[-1], 0, len(a) - 1, i, v))
print(query(roots[1], 0, len(a) - 1, 1, 5), query(roots[0], 0, len(a) - 1, 1, 5))   #@query
print(len(roots), "versions")                          #@done`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

struct Node { int s; Node *l, *r; };
Node* mk(int s, Node* l = nullptr, Node* r = nullptr) { return new Node{s, l, r}; }
Node* build(const vector<int>& a, int lo, int hi) {
    if (lo == hi) return mk(a[lo]);
    int m = (lo + hi) / 2; Node* l = build(a, lo, m); Node* r = build(a, m + 1, hi);
    return mk(l->s + r->s, l, r);
}
Node* update(Node* x, int lo, int hi, int i, int v) {
    if (lo == hi) return mk(v);
    int m = (lo + hi) / 2;
    Node* l = i <= m ? update(x->l, lo, m, i, v) : x->l;              //@update
    Node* r = i <= m ? x->r : update(x->r, m + 1, hi, i, v);
    return mk(l->s + r->s, l, r);
}
int query(Node* x, int lo, int hi, int l, int r) {
    if (r < lo || hi < l) return 0;
    if (l <= lo && hi <= r) return x->s;
    int m = (lo + hi) / 2;
    return query(x->l, lo, m, l, r) + query(x->r, m + 1, hi, l, r);
}

int main() {
    vector<int> a = {3, 1, 4, 1, 5, 9, 2, 6}; int n = a.size();
    vector<Node*> roots = {build(a, 0, n - 1)};                        //@build
    int ups[][2] = {{2, 7}, {5, 0}, {2, 1}};
    for (auto& u : ups) roots.push_back(update(roots.back(), 0, n - 1, u[0], u[1]));
    cout << query(roots[1], 0, n - 1, 1, 5) << " " << query(roots[0], 0, n - 1, 1, 5) << endl;   //@query
    cout << roots.size() << " versions" << endl;                       //@done
}`,
    java: `import java.util.*;

public class PersistentSegTree {
    record Node(int s, Node l, Node r) {}
    static Node build(int[] a, int lo, int hi) {
        if (lo == hi) return new Node(a[lo], null, null);
        int m = (lo + hi) / 2; Node l = build(a, lo, m), r = build(a, m + 1, hi);
        return new Node(l.s() + r.s(), l, r);
    }
    static Node update(Node x, int lo, int hi, int i, int v) {
        if (lo == hi) return new Node(v, null, null);
        int m = (lo + hi) / 2;
        Node l = i <= m ? update(x.l(), lo, m, i, v) : x.l();              //@update
        Node r = i <= m ? x.r() : update(x.r(), m + 1, hi, i, v);
        return new Node(l.s() + r.s(), l, r);
    }
    static int query(Node x, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) return 0;
        if (l <= lo && hi <= r) return x.s();
        int m = (lo + hi) / 2;
        return query(x.l(), lo, m, l, r) + query(x.r(), m + 1, hi, l, r);
    }

    public static void main(String[] args) {
        int[] a = {3, 1, 4, 1, 5, 9, 2, 6}; int n = a.length;
        List<Node> roots = new ArrayList<>(List.of(build(a, 0, n - 1)));    //@build
        for (int[] u : new int[][] {{2, 7}, {5, 0}, {2, 1}}) roots.add(update(roots.get(roots.size() - 1), 0, n - 1, u[0], u[1]));
        System.out.println(query(roots.get(1), 0, n - 1, 1, 5) + " " + query(roots.get(0), 0, n - 1, 1, 5));   //@query
        System.out.println(roots.size() + " versions");                      //@done
    }
}`,
  },
  lineNotes: {
    build: 'Version 0: an ordinary segment tree.',
    update: 'Copy the path, share everything else.',
    query: 'Start from the chosen version’s root.',
    done: 'Memory grows by about log n per version.',
  },
  predict: { misconceptions: pstMisconceptions },
  practice: (rng) => [
    { id: 'pst-mcq-1', type: 'mcq', prompt: 'How many NEW nodes does one point update create in a persistent segment tree over n = 16 elements?', options: ['1', '5', '16', '31'], answer: 1, explanation: 'The root-to-leaf path has log₂ 16 + 1 = 5 nodes.', hint: 'Count the levels.' },
    { id: 'pst-mcq-2', type: 'mcq', prompt: 'Why does the old version stay correct after an update?', options: ['It is copied completely', 'No node reachable from the old root is ever modified', 'Old versions are recomputed on demand', 'It does not'], answer: 1, explanation: 'Updates only create new nodes; shared nodes are never changed.', hint: 'Immutability.' },
    { id: 'pst-mcq-3', type: 'mcq', prompt: 'Default example: sum of a[1..5] in version 1 (after setting a[2] = 7)?', options: ['20', '23', '26', '29'], answer: 1, explanation: '1 + 7 + 1 + 5 + 9 = 23 (version 0 gives 20).', hint: 'Apply only the first update.', check: () => tracePersistentSeg(PST_SAMPLE.arr, PST_SAMPLE.updates, [1, 1, 5]).at(-1).vars.answer === 23 },
    traceState({
      id: 'pst-trace-1', trace: (i) => tracePersistentSeg(i.arr, i.updates, [i.ver, i.l, i.r]), input: { arr: [2, 4, 6, 8], updates: [[1, 10], [3, 0]], ver: 1, l: 0, r: 3 }, rng,
      randomInput: (r) => { const n = randInt(r, 4, 8); const l = randInt(r, 0, n - 2); return { arr: Array.from({ length: n }, () => randInt(r, 0, 9)), updates: Array.from({ length: 2 }, () => [randInt(r, 0, n - 1), randInt(r, 0, 9)]), ver: randInt(r, 0, 2), l, r: randInt(r, l, n - 1) }; },
      pick: (s) => s.at(-1), select: (s) => [s.vars.answer, s.vars.nodes],
      prompt: (i) => `Array [${i.arr.join(', ')}] is version 0; updates ${i.updates.map(([a, b]) => `a[${a}] = ${b}`).join(', then ')} create versions 1 and 2. Type the sum of a[${i.l}..${i.r}] in version ${i.ver}, then the total number of nodes stored for all versions.`,
      explanation: (i) => { const v = tracePersistentSeg(i.arr, i.updates, [i.ver, i.l, i.r]).at(-1).vars; return `Sum ${v.answer}; ${v.nodes} nodes (2n − 1 plus one root-to-leaf path per update).`; },
      hint: 'Each update adds one node per level of the tree.',
    }),
    predictNext({
      id: 'pst-next-1', trace: (i) => tracePersistentSeg(i.arr, i.updates, [i.ver, i.l, i.r]), input: PST_SAMPLE, rng,
      randomInput: (r) => { const n = randInt(r, 5, 8); return { arr: Array.from({ length: n }, () => randInt(r, 0, 9)), updates: Array.from({ length: 3 }, () => [randInt(r, 0, n - 1), randInt(r, 0, 9)]), ver: 0, l: 0, r: n - 1 }; },
      inputLabel: (i) => `array [${i.arr.join(', ')}], updates ${i.updates.map(([a, b]) => `a[${a}] = ${b}`).join(', ')}`,
      pickIndex: after(['update'], 1),
      misconceptions: pstMisconceptions,
    }),
    { id: 'pst-err-1', type: 'find-error', prompt: 'After an update, queries on OLD versions return new values. Which line is wrong?', code: `def update(x, lo, hi, i, v):
    if lo == hi:
        x.s = v
        return x
    ...`, options: ['def update(x, lo, hi, i, v):', 'if lo == hi:', 'x.s = v  (modifies a shared node)', 'return x'], answer: 2, explanation: 'Return a NEW leaf Node(v); the old leaf belongs to earlier versions.', hint: 'Who else points to x?' },
  ],
};

// ── Rope ────────────────────────────────────────────────────────────────────
const ROPE_SAMPLE = { pieces: 'hello my na me is rope', index: 12 };
const splitPieces = (s) => String(s).trim().split(/\s+/).filter(Boolean);
function ropeMisconceptions({ next, steps }) {
  const { i, w } = next.vars;
  if (next.line === 'right') return realWording(steps, [`Index ${i} ≥ weight ${w}: go right with index ${i} − ${w} = ${i}.`], next);   // forgets to subtract the weight
  if (next.line === 'left') return realWording(steps, [`Index ${i} ≥ weight ${w}: go right with index ${i} − ${w} = ${i - w}.`], next);   // compares with ≤ instead of <
  return [];
}

export const rope = {
  topicId: 'advanced-ds',
  subtopicId: 'rope',
  title: 'Rope (Strings as Concatenation Trees)',
  summary: 'Store a long string as a binary tree of short pieces. Each internal node keeps the length of its left subtree (its weight); indexing walks down by weights in O(height), and concatenation just adds one node.',
  content: {
    introduction: `Editing a long text stored as one array is expensive: inserting in the middle shifts everything (O(n)), and concatenating copies both strings.

A **rope** stores the text in the **leaves** of a binary tree, as short pieces. Each internal node stores its **weight** = the **total length of its left subtree**.

- **Concatenate** two ropes: make a new root with the two ropes as children; its weight is the length of the left rope. **O(1)** — no characters are copied.
- **Index i:** at a node, if i < weight go **left**; otherwise go **right with i − weight**. At a leaf, return its character i. **O(height)**, i.e. O(log n) when balanced.
- **Split** and **insert** are built from walking down the same way and re-linking subtrees.

This lesson builds a balanced rope from the pieces by concatenating neighbours level by level, then indexes it.`,
    motivation: 'Ropes are used by text editors and string libraries for huge documents where frequent inserts, deletes and concatenations would make arrays too slow. They show how storing a sub-tree aggregate (the weight) turns a tree into a positional index.',
    realWorld: ['Text editors (e.g. xi-editor, some IDE buffers)', 'String libraries in functional languages', 'Large log or document manipulation', 'Undo-friendly editing (with persistence)', 'Similar ideas: piece tables, implicit treaps'],
    concepts: ['Leaves store pieces', 'Weight = length of the left subtree', 'Indexing by weights', 'O(1) concatenation', 'Balance keeps height O(log n)', 'Split/insert/delete by re-linking'],
    howItWorks: ['Leaves hold the pieces; concatenation creates a node with weight = left length.', 'To find character i: at an internal node compare i with the weight; go left, or go right with i − weight.', 'At the leaf, take character i of its piece.'],
    complexity: {
      rows: [
        { label: 'Concatenate', value: 'O(1)', note: '(+ rebalancing when needed)' },
        { label: 'Index', value: 'O(height) = O(log n) balanced', note: 'Internal steps ≤ ⌈log₂ pieces⌉ (checked by the complexity strip).' },
        { label: 'Insert / delete / split', value: 'O(log n)', note: 'With rebalancing.' },
        { label: 'Array string insert', value: 'O(n)', note: 'For comparison.' },
      ],
      properties: ['Indexing equals indexing the concatenated string (tested on 300 random ropes)', 'No characters are copied by concatenation'],
    },
    advantages: ['Cheap edits in the middle of huge texts', 'O(1) concatenation', 'Works well with persistence/undo'],
    limitations: ['Slower sequential access than arrays (pointer chasing)', 'Needs rebalancing to keep the height small', 'Overhead for short strings'],
    mistakes: [
      { mistake: 'Forgetting to subtract the weight when going right.', fix: 'The right subtree starts at position weight, so use i − weight.' },
      { mistake: 'Storing the total length instead of the left length as the weight.', fix: 'The weight is the length of the LEFT subtree only.' },
      { mistake: 'Never rebalancing.', fix: 'Repeated concatenations to one side make the tree a list.' },
    ],
  },
  visual: {
    fields: [textField('pieces', 'Pieces (separated by spaces)', { maxLength: 60, allowed: /^[a-z ]+$/, allowedLabel: 'lowercase letters and spaces' }, 'Up to 8 pieces'), intField('index', 'Index to look up', { min: 0, max: 60 })],
    defaults: ROPE_SAMPLE,
    presets: [
      { label: 'Six pieces, index 12', input: ROPE_SAMPLE },
      { label: 'Index 0', input: { pieces: 'ab cd ef gh', index: 0 } },
      { label: 'Last character', input: { pieces: 'data structures are fun', index: 19 } },
    ],
    random: () => { const p = Array.from({ length: 5 }, () => 'abcdefgh'.slice(0, 1 + Math.floor(Math.random() * 4))); return { pieces: p.join(' '), index: Math.floor(Math.random() * p.join('').length) }; },
    validate: ({ pieces, index }) => { const p = splitPieces(pieces); if (!p.length) return 'Give at least one piece.'; if (p.length > 8) return 'At most 8 pieces.'; return index >= p.join('').length ? `The text has ${p.join('').length} characters: use an index below that.` : null; },
    trace: ({ pieces, index }) => traceRope(splitPieces(pieces), index),
    View: TreeView,
    legend: [{ mark: 'found', label: 'New node / leaf found' }, { mark: 'active', label: 'Visited while indexing' }],
  },
  code: {
    pseudo: `leaves ← pieces                                      //@leaves
concatenate neighbours: node.weight ← length(left)   //@concat
index(i): if i < weight: go left                     //@left
          else: go right with i − weight             //@right
at the leaf: return piece[i]                         //@found
                                                     //@done`,
    python: `class Rope:
    def __init__(self, s=None, left=None, right=None):
        self.s, self.left, self.right = s, left, right
        self.length = len(s) if s is not None else left.length + right.length
        self.weight = len(s) if s is not None else left.length   #@concat


def build(pieces):
    level = [Rope(p) for p in pieces]                  #@leaves
    while len(level) > 1:
        level = [Rope(left=level[k], right=level[k + 1]) if k + 1 < len(level) else level[k]
                 for k in range(0, len(level), 2)]
    return level[0]


def index(node, i):
    while node.s is None:
        if i < node.weight:
            node = node.left                           #@left
        else:
            i -= node.weight                           #@right
            node = node.right
    return node.s[i]                                   #@found


pieces = ["hello", "my", "na", "me", "is", "rope"]
print(index(build(pieces), 12), "".join(pieces)[12])   #@done`,
    cpp: `#include <iostream>
#include <string>
#include <vector>
using namespace std;

struct Rope { string s; bool leaf; int length, weight; Rope *left = nullptr, *right = nullptr; };
Rope* leafOf(const string& s) { return new Rope{s, true, (int)s.size(), (int)s.size()}; }   //@leaves
Rope* concat(Rope* a, Rope* b) { Rope* r = new Rope{"", false, a->length + b->length, a->length}; r->left = a; r->right = b; return r; }   //@concat

char index(Rope* x, int i) {
    while (!x->leaf) {
        if (i < x->weight) x = x->left;                                //@left
        else { i -= x->weight; x = x->right; }                         //@right
    }
    return x->s[i];                                                    //@found
}

int main() {
    vector<string> pieces = {"hello", "my", "na", "me", "is", "rope"};
    vector<Rope*> level; for (auto& p : pieces) level.push_back(leafOf(p));
    while (level.size() > 1) {
        vector<Rope*> next;
        for (size_t k = 0; k < level.size(); k += 2) next.push_back(k + 1 < level.size() ? concat(level[k], level[k + 1]) : level[k]);
        level = next;
    }
    string text; for (auto& p : pieces) text += p;
    cout << index(level[0], 12) << " " << text[12] << endl;            //@done
}`,
    java: `import java.util.*;

public class Rope {
    String s; Rope left, right; int length, weight;
    Rope(String s) { this.s = s; length = weight = s.length(); }                 //@leaves
    Rope(Rope a, Rope b) { left = a; right = b; length = a.length + b.length; weight = a.length; }   //@concat

    static char index(Rope x, int i) {
        while (x.s == null) {
            if (i < x.weight) x = x.left;                                    //@left
            else { i -= x.weight; x = x.right; }                             //@right
        }
        return x.s.charAt(i);                                                //@found
    }

    public static void main(String[] args) {
        String[] pieces = {"hello", "my", "na", "me", "is", "rope"};
        List<Rope> level = new ArrayList<>(); for (String p : pieces) level.add(new Rope(p));
        while (level.size() > 1) {
            List<Rope> next = new ArrayList<>();
            for (int k = 0; k < level.size(); k += 2) next.add(k + 1 < level.size() ? new Rope(level.get(k), level.get(k + 1)) : level.get(k));
            level = next;
        }
        System.out.println(index(level.get(0), 12) + " " + String.join("", pieces).charAt(12));   //@done
    }
}`,
  },
  lineNotes: {
    leaves: 'The text lives only in the leaves.',
    concat: 'A new node costs O(1); its weight is the length of its left part.',
    left: 'The position lies inside the left part.',
    right: 'Skip the left part: positions shift by the weight.',
    found: 'Inside a single short piece.',
    done: 'Indexing cost = tree height.',
  },
  predict: { misconceptions: ropeMisconceptions },
  practice: (rng) => [
    { id: 'rope-mcq-1', type: 'mcq', prompt: 'What does an internal rope node’s weight store?', options: ['The total length of its subtree', 'The length of its LEFT subtree', 'Its height', 'The number of leaves'], answer: 1, explanation: 'That is exactly what is needed to decide left/right while indexing.', hint: 'What decides the direction?' },
    { id: 'rope-mcq-2', type: 'mcq', prompt: 'Concatenating two ropes costs…', options: ['O(total length)', 'O(1): one new node', 'O(log n) copies', 'O(n log n)'], answer: 1, explanation: 'Only a new root is created; no characters move (rebalancing aside).', hint: 'Are any characters copied?' },
    { id: 'rope-mcq-3', type: 'mcq', prompt: 'Default rope ("hello", "my", "na", "me", "is", "rope"): which character is at index 12?', options: ["'e'", "'i'", "'s'", "'r'"], answer: 2, explanation: '"hello" covers 0–4, "my" 5–6, "na" 7–8, "me" 9–10 and "is" 11–12, so index 12 is \'s\'.', hint: 'Add up the piece lengths.', check: () => traceRope(splitPieces(ROPE_SAMPLE.pieces), 12).at(-1).vars.ch === 's' },
    traceState({
      id: 'rope-trace-1', trace: (i) => traceRope(splitPieces(i.pieces), i.index), input: { pieces: 'ab cde f ghij', index: 7 }, rng,
      randomInput: (r) => { const p = Array.from({ length: randInt(r, 3, 6) }, () => 'abcdefgh'.slice(0, randInt(r, 1, 4))); return { pieces: p.join(' '), index: randInt(r, 0, p.join('').length - 1) }; },
      pick: (s) => s.find((x) => x.line === 'found'), select: (s) => [s.vars.local],
      prompt: (i) => `A balanced rope is built from the pieces ${splitPieces(i.pieces).map((p) => `"${p}"`).join(', ')} (neighbours concatenated pairwise, level by level). Index ${i.index} ends in some leaf: at which position INSIDE that leaf’s piece?`,
      explanation: (i) => { const s = traceRope(splitPieces(i.pieces), i.index).find((x) => x.line === 'found'); return `Position ${s.vars.local}.`; },
      hint: 'Subtract the lengths of all pieces before the leaf.',
    }),
    predictNext({
      id: 'rope-next-1', trace: (i) => traceRope(splitPieces(i.pieces), i.index), input: ROPE_SAMPLE, rng,
      randomInput: (r) => { const p = Array.from({ length: randInt(r, 5, 8) }, () => 'abcdefgh'.slice(0, randInt(r, 1, 4))); return { pieces: p.join(' '), index: randInt(r, 0, p.join('').length - 1) }; },
      inputLabel: (i) => `pieces ${splitPieces(i.pieces).map((p) => `"${p}"`).join(', ')}, index ${i.index}`,
      pickIndex: after(['left', 'right'], 1),
      misconceptions: ropeMisconceptions,
    }),
    { id: 'rope-err-1', type: 'find-error', prompt: 'This rope index returns wrong characters for positions in right subtrees. Which line is wrong?', code: `while node.s is None:
    if i < node.weight:
        node = node.left
    else:
        node = node.right`, options: ['while node.s is None:', 'if i < node.weight:', 'node = node.left', 'node = node.right  (i is not reduced by the weight)'], answer: 3, explanation: 'Going right must also do i -= node.weight.', hint: 'Where does the right subtree start?' },
  ],
};

// ── Skip list ───────────────────────────────────────────────────────────────
const SKIP_SAMPLE = { keys: [3, 7, 12, 19, 25, 31, 38, 44, 50], target: 38, seed: 4 };
function skipMisconceptions({ next, steps }) {
  const { lv, next: k, target, from } = next.vars;
  if (next.line === 'right') return realWording(steps, [`Level ${lv}: next key ${k} ≥ ${target} — drop down from ${from}.`], next);   // drops too early (wrong comparison)
  if (next.line === 'down' && k !== undefined) return realWording(steps, [`Level ${lv}: next key ${k} < ${target} — move right.`], next);   // overshoots the target
  return [];
}

export const skipList = {
  topicId: 'advanced-ds',
  subtopicId: 'skip-list',
  title: 'Skip List (Randomized Express Lanes)',
  summary: 'A sorted linked list with extra "express" levels: each node is promoted to the next level with probability ½. Search moves right while the next key is smaller, else drops down — expected O(log n).',
  content: {
    introduction: `Searching a sorted **linked list** takes O(n): you can only walk forward. A **skip list** adds **express lanes**:

- level 1 is the full sorted list;
- each node also appears on level 2 with probability ½, on level 3 with probability ¼, … (coin flips);
- every level is a sorted linked list starting at a **head** node (−∞).

**Search for x:** start at the head on the top level; **move right** while the next key is **smaller than x**; otherwise **drop down** a level. On level 1 the next key is x if it is present.

Each level has about half the nodes of the level below, so there are about log₂ n levels, and the expected number of right moves per level is about 1 — **expected O(log n)** search, insert and delete, with simple code and no rotations. (The lesson’s coin flips come from a seeded random generator so the steps can be replayed; change the seed for different levels.)`,
    motivation: 'Skip lists offer balanced-tree performance with linked-list simplicity, and they are easy to make concurrent. Redis uses them for sorted sets, and LevelDB/RocksDB for in-memory tables.',
    realWorld: ['Redis sorted sets (ZSET)', 'LevelDB / RocksDB memtables', 'Concurrent ordered maps (Java ConcurrentSkipListMap)', 'Priority queues', 'Distributed hash tables'],
    concepts: ['Sorted linked list levels', 'Promotion with probability ½', 'Right-then-down search', 'Expected log₂ n levels', 'Expected O(log n) operations', 'No rebalancing'],
    howItWorks: ['Start at the head on the highest level.', 'While the next node’s key < x: move right.', 'Otherwise drop down one level (if already on level 1, stop).', 'x is present iff the next node on level 1 has key x. Insert: search, then splice the new node into its first L levels (L from coin flips).'],
    complexity: {
      rows: [
        { label: 'Search / insert / delete', value: 'O(log n) expected', note: 'Comparisons ≤ n always (checked by the complexity strip).' },
        { label: 'Worst case', value: 'O(n)', note: 'Very unlucky coin flips.' },
        { label: 'Space', value: 'O(n) expected', note: 'About 2 pointers per node on average.' },
      ],
      properties: ['Search result equals membership (tested on 300 random lists)', 'Every level is sorted'],
    },
    advantages: ['Simple code, no rotations', 'Good concurrency', 'Ordered iteration for free'],
    limitations: ['Only expected (probabilistic) guarantees', 'Extra pointers per node', 'Less cache-friendly than arrays or B-trees'],
    mistakes: [
      { mistake: 'Moving right while next key ≤ x.', fix: 'Stop before a key ≥ x so the target is found as the NEXT node on level 1.' },
      { mistake: 'Starting each level from the head again.', fix: 'Drop down from the current node — that is where the speed comes from.' },
      { mistake: 'Promoting deterministically (every 2nd node).', fix: 'Deterministic patterns break after inserts; use coin flips.' },
    ],
  },
  visual: {
    fields: [listField('keys', 'Keys', { minLength: 1, maxLength: 10, min: 1, max: 99 }), intField('target', 'Search for', { min: 1, max: 99 }), intField('seed', 'Coin-flip seed', { min: 1, max: 999 })],
    defaults: SKIP_SAMPLE,
    presets: [
      { label: 'Nine keys, found', input: SKIP_SAMPLE },
      { label: 'Not present', input: { ...SKIP_SAMPLE, target: 26 } },
      { label: 'Different coin flips (seed 9)', input: { ...SKIP_SAMPLE, seed: 9 } },
    ],
    random: () => { const keys = distinct(Math.random, 9, 1, 60); return { keys, target: keys[Math.floor(Math.random() * 9)], seed: 1 + Math.floor(Math.random() * 99) }; },
    trace: ({ keys, target, seed }) => traceSkipList(keys, target, seed),
    View: DPView,
    legend: [{ mark: 'active', label: 'Search path' }, { mark: 'compare', label: 'Key that stopped a level' }, { mark: 'found', label: 'Target' }],
  },
  code: {
    pseudo: `levels from coin flips; head on every level          //@init
x ← head on the top level
while true:
  if next(x) < target: x ← next(x)                    //@right
  else if level > 1: drop down                         //@down
  else stop
found iff next(x) = target                            //@found
                                                      //@missing`,
    python: `import random


def build(keys, rng, max_level=4):
    levels = {}
    for k in sorted(keys):
        lvl = 1
        while lvl < max_level and rng.random() < 0.5:
            lvl += 1
        levels[k] = lvl                                #@init
    return levels


def search(levels, target):
    keys = sorted(levels)
    pos, comparisons = -1, 0
    for lv in range(max(levels.values()), 0, -1):
        while True:
            nxt = next((i for i in range(pos + 1, len(keys)) if levels[keys[i]] >= lv), None)
            if nxt is None:
                break                                  #@down
            comparisons += 1
            if keys[nxt] < target:
                pos = nxt                              #@right
            else:
                break
    found = pos + 1 < len(keys) and keys[pos + 1] == target   #@found
    return found, comparisons                          #@missing


levels = {3: 1, 7: 2, 12: 1, 19: 3, 25: 1, 31: 2, 38: 1, 44: 2, 50: 1}   # fixed example levels
print(search(levels, 38), search(levels, 26))`,
    cpp: `#include <iostream>
#include <map>
#include <vector>
using namespace std;

int main() {
    map<int, int> levels = {{3, 1}, {7, 2}, {12, 1}, {19, 3}, {25, 1}, {31, 2}, {38, 1}, {44, 2}, {50, 1}};   //@init
    vector<int> keys; int top = 1;
    for (auto [k, l] : levels) { keys.push_back(k); top = max(top, l); }
    for (int target : {38, 26}) {
        int pos = -1, comparisons = 0;
        for (int lv = top; lv >= 1; lv--) {
            while (true) {
                int nxt = -1;
                for (int i = pos + 1; i < (int)keys.size(); i++) if (levels[keys[i]] >= lv) { nxt = i; break; }
                if (nxt == -1) break;                                  //@down
                comparisons++;
                if (keys[nxt] < target) pos = nxt;                     //@right
                else break;
            }
        }
        bool found = pos + 1 < (int)keys.size() && keys[pos + 1] == target;   //@found
        cout << (found ? "True" : "False") << " " << comparisons << " ";       //@missing
    }
    cout << endl;
}`,
    java: `import java.util.*;

public class SkipList {
    public static void main(String[] args) {
        TreeMap<Integer, Integer> levels = new TreeMap<>(Map.of(3, 1, 7, 2, 12, 1, 19, 3, 25, 1, 31, 2, 38, 1, 44, 2, 50, 1));   //@init
        List<Integer> keys = new ArrayList<>(levels.keySet());
        int top = Collections.max(levels.values());
        StringBuilder out = new StringBuilder();
        for (int target : new int[] {38, 26}) {
            int pos = -1, comparisons = 0;
            for (int lv = top; lv >= 1; lv--) {
                while (true) {
                    int nxt = -1;
                    for (int i = pos + 1; i < keys.size(); i++) if (levels.get(keys.get(i)) >= lv) { nxt = i; break; }
                    if (nxt == -1) break;                                    //@down
                    comparisons++;
                    if (keys.get(nxt) < target) pos = nxt;                   //@right
                    else break;
                }
            }
            boolean found = pos + 1 < keys.size() && keys.get(pos + 1) == target;   //@found
            out.append(found ? "True" : "False").append(" ").append(comparisons).append(" ");   //@missing
        }
        System.out.println(out.toString().trim());
    }
}`,
  },
  lineNotes: {
    init: 'Each key’s height comes from coin flips.',
    right: 'Still smaller than the target: skip ahead on this lane.',
    down: 'The next key would overshoot: take a slower lane.',
    found: 'On level 1 the next key is the target.',
    missing: 'The next key on level 1 is larger: the target is absent.',
  },
  predict: { misconceptions: skipMisconceptions },
  practice: (rng) => [
    { id: 'skip-mcq-1', type: 'mcq', prompt: 'During a skip-list search, when do you drop down a level?', options: ['After every step', 'When the next key on this level is ≥ the target (or there is none)', 'When the next key is smaller', 'Only at the head'], answer: 1, explanation: 'Moving right would overshoot.', hint: 'Right while smaller.' },
    { id: 'skip-mcq-2', type: 'mcq', prompt: 'With promotion probability ½, about how many levels does a skip list of n keys have?', options: ['n', 'n / 2', 'log₂ n', '2'], answer: 2, explanation: 'Each level keeps about half the keys of the one below.', hint: 'Halving repeatedly.' },
    { id: 'skip-mcq-3', type: 'mcq', prompt: 'What kind of guarantee does a skip list give?', options: ['Worst-case O(log n)', 'Expected O(log n) over the coin flips', 'Amortised O(1)', 'O(n) always'], answer: 1, explanation: 'The bound holds in expectation; unlucky flips can be slow.', hint: 'Randomness.' },
    traceState({
      id: 'skip-trace-1', trace: (i) => traceSkipList(i.keys, i.target, i.seed), input: SKIP_SAMPLE, rng,
      randomInput: (r) => { const keys = distinct(r, 7, 1, 50); return { keys, target: r() < 0.7 ? keys[randInt(r, 0, 6)] : randInt(r, 1, 50), seed: randInt(r, 1, 99) }; },
      pick: (s) => s.at(-1), select: (s) => [s.vars.found ? 1 : 0, s.vars.comparisons],
      prompt: (i) => { const sorted = [...new Set(i.keys)].sort((a, b) => a - b); return `Skip list with keys and levels ${sorted.map((k) => `${k}:${skipLevel(k, i.seed)}`).join(', ')}. Search for ${i.target}. Type 1 if found (0 if not), then how many next-node comparisons the search makes.`; },
      explanation: (i) => { const v = traceSkipList(i.keys, i.target, i.seed).at(-1).vars; return `${v.found ? 'Found' : 'Not found'} after ${v.comparisons} comparisons.`; },
      hint: 'Count one comparison every time you look at a next node (moving right or deciding to drop).',
    }),
    predictNext({
      id: 'skip-next-1', trace: (i) => traceSkipList(i.keys, i.target, i.seed), input: SKIP_SAMPLE, rng,
      randomInput: (r) => { const keys = distinct(r, 9, 1, 60); return { keys, target: keys[randInt(r, 0, 8)], seed: randInt(r, 1, 99) }; },
      inputLabel: (i) => { const sorted = [...new Set(i.keys)].sort((a, b) => a - b); return `keys:levels ${sorted.map((k) => `${k}:${skipLevel(k, i.seed)}`).join(', ')}, target ${i.target}`; },
      pickIndex: after(['right', 'down'], 1),
      misconceptions: skipMisconceptions,
    }),
    { id: 'skip-err-1', type: 'find-error', prompt: 'This search sometimes skips past the target. Which line is wrong?', code: `while x.next[lv] and x.next[lv].key <= target:
    x = x.next[lv]
# after all levels:
return x.next[0] and x.next[0].key == target`, options: ['while … key <= target  (moves onto the target itself)', 'x = x.next[lv]', 'the comment', 'return … == target'], answer: 0, explanation: 'With ≤ the search can stand ON the target and then test the node after it. Use < and check the next node.', hint: 'Where should the search stop?' },
  ],
};

export default [treap, splayTree, persistentSegTree, rope, skipList];
