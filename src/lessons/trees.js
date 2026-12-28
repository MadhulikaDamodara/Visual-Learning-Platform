import { inorderValues, traceBstOps, traceTraversal } from '../algorithms/trees';
import { BstView } from '../engine/views/StructureViews';
import { listField, opsField, selectField } from '../engine/fields';
import { randomDistinct } from '../engine/inputs';
import { pickOne, predictNext, traceState } from '../practice/generators';
import { treeHeight } from '../practice/checks';

// ── Practice helpers (Stage 1 audit ED-01 / ED-02) ──────────────────────────
function findNode(root, val) {
  for (let c = root; c; c = val < c.val ? c.left : c.right) if (c.val === val) return c;
  return null;
}
function parentOf(root, val) {
  let p = null;
  for (let c = root; c && c.val !== val; c = val < c.val ? c.left : c.right) p = c;
  return p;
}
const compareMsg = (key, v) => `insert ${key}: ${key} ${key < v ? '<' : '>'} ${v}, go ${key < v ? 'left' : 'right'}.`;
function bstMisconceptions({ cur }) {
  const { key, node } = cur.vars;
  const n = findNode(cur.state.root, node);
  const dir = key < node ? 'left' : 'right';
  const opp = dir === 'left' ? 'right' : 'left';
  const out = [`The ${dir} child of ${node} is empty: attach ${key} there as a new leaf.`]; // attaches too early
  if (n?.[opp]) out.push(compareMsg(key, n[opp].val)); // went the wrong way
  else out.push(`The ${opp} child of ${node} is empty: attach ${key} there as a new leaf.`);
  const child = n?.[dir];
  if (child) out.push(`insert ${key}: ${key} ${key < child.val ? '>' : '<'} ${child.val}, go ${key < child.val ? 'right' : 'left'}.`); // misreads the comparison
  return out;
}

function traversalMisconceptions({ cur, input }) {
  const order = input.order;
  const node = findNode(cur.state.root, cur.vars.node);
  const out = cur.state.lists[1].items;
  const visit = (v) => `Visit ${v} → output [${[...out, v].join(', ')}].`;
  const res = [];
  if (!out.includes(node.val)) res.push(visit(node.val)); // visits at the wrong time
  if (node.left) res.push(`Recurse into the left subtree of ${node.val} (${node.left.val}).`);
  if (node.right) res.push(`Recurse into the right subtree of ${node.val} (${node.right.val}).`);
  for (const c of [node.left, node.right]) if (c && !out.includes(c.val)) res.push(visit(c.val));
  const parent = parentOf(cur.state.root, node.val);
  // Visiting the wrong node now (same shape as the right answer, so the output list gives nothing away).
  const sibling = parent && (parent.left?.val === node.val ? parent.right : parent.left);
  for (const c of [parent, sibling, cur.state.root]) if (c && !out.includes(c.val)) res.push(visit(c.val));
  for (const v of inorderValues(cur.state.root)) if (!out.includes(v)) res.push(visit(v)); // any other unvisited node
  res.push(`${order}(${node.val}) is finished — return to the caller${parent ? ` (${parent.val})` : ''}.`);
  return res;
}

const uniqueCheck = (values) => (new Set(values).size !== values.length ? 'Values must be distinct (a BST here stores unique keys).' : null);

export const bst = {
  topicId: 'trees',
  subtopicId: 'bst',
  title: 'Binary Search Tree',
  summary: 'A binary tree where every left subtree is smaller and every right subtree is larger.',
  content: {
    introduction: `A **binary search tree (BST)** is a binary tree with the **BST property**: for every node, all keys in its **left** subtree are **smaller** and all keys in its **right** subtree are **larger**.

That property turns every operation into a walk down **one path**: compare with the node, go left if smaller, right if larger. Searching, inserting and deleting therefore take time proportional to the tree's **height** h.`,
    motivation: 'A BST keeps data sorted while still allowing fast insertion and deletion — something neither a sorted array (slow inserts) nor a hash table (no order) provides. It is the foundation of balanced trees (AVL, red-black) used in std::map, TreeMap and database indexes.',
    realWorld: ['Ordered maps and sets: C++ std::map/std::set, Java TreeMap (balanced BSTs)', 'Database and filesystem indexes (B-trees generalise BSTs)', 'Range queries: all keys between a and b', 'Auto-complete and leaderboards that must stay sorted'],
    concepts: ['BST property (left < node < right)', 'Height h: O(log n) when balanced, O(n) when skewed', 'Search/insert follow one root-to-leaf path', 'Three deletion cases: leaf, one child, two children', 'In-order successor (smallest key in the right subtree)', 'In-order traversal visits keys in sorted order'],
    howItWorks: [
      'Search(k): start at the root; if k equals the node → found; if smaller go left, else go right; reaching null → not present.',
      'Insert(k): search for k; attach a new leaf where the search fell off the tree.',
      'Delete(k), leaf: remove it.',
      'Delete(k), one child: replace the node with its child.',
      'Delete(k), two children: copy the in-order successor\'s key into the node, then delete the successor (which has no left child).',
    ],
    complexity: {
      rows: [
        { label: 'Search / insert / delete (balanced)', value: 'O(log n)', note: 'Height ≈ log₂ n.' },
        { label: 'Search / insert / delete (worst)', value: 'O(n)', note: 'Inserting sorted data creates a linked-list-shaped tree.' },
        { label: 'In-order traversal', value: 'O(n)', note: 'Visits every node once, in sorted order.' },
        { label: 'Space', value: 'O(n)', note: 'One node per key (+ O(h) recursion).' },
      ],
      properties: ['Ordered', 'Dynamic', 'Performance depends on height'],
    },
    advantages: ['Keeps keys sorted with dynamic inserts and deletes', 'Supports ordered queries: min, max, successor, range', 'O(log n) operations when balanced'],
    limitations: ['Unbalanced BSTs degrade to O(n) — e.g. inserting 1, 2, 3, 4, 5', 'Needs self-balancing (AVL/red-black) for guaranteed performance', 'More memory and slower constant factors than a hash table for plain lookups'],
    mistakes: [
      { mistake: 'Checking only a node\'s direct children to validate a BST.', fix: 'The property applies to the whole subtree: every key in the left subtree must be smaller, not just the left child.' },
      { mistake: 'In two-child deletion, using the in-order PREDECESSOR\'s or successor\'s position but forgetting to delete it from its old place.', fix: 'Copy the key, then recursively delete the successor from the right subtree.' },
      { mistake: 'Assuming BST operations are always O(log n).', fix: 'Only if the tree is balanced. Sorted insertion order makes height n.' },
    ],
  },
  visual: {
    fields: [
      listField('initial', 'Build tree from', { minLength: 0, maxLength: 10, min: 1, max: 99 }, 'Distinct values 1–99, inserted in this order'),
      opsField('ops', 'Operations', { search: 1, insert: 1, delete: 1 }, { maxOps: 6, min: 1, max: 99 }),
    ],
    defaults: { initial: [50, 30, 70, 20, 40, 60, 80], ops: [{ op: 'search', arg: 60 }, { op: 'insert', arg: 35 }, { op: 'delete', arg: 30 }, { op: 'delete', arg: 50 }] },
    presets: [
      { label: 'Search, insert, delete', input: { initial: [50, 30, 70, 20, 40, 60, 80], ops: [{ op: 'search', arg: 60 }, { op: 'insert', arg: 35 }, { op: 'delete', arg: 30 }, { op: 'delete', arg: 50 }] } },
      { label: 'Delete a leaf / one child / two children', input: { initial: [40, 20, 60, 10, 30, 50, 70, 65], ops: [{ op: 'delete', arg: 10 }, { op: 'delete', arg: 70 }, { op: 'delete', arg: 40 }] } },
      { label: 'Skewed tree (sorted inserts)', input: { initial: [10, 20, 30, 40, 50], ops: [{ op: 'search', arg: 50 }] } },
      { label: 'Search for a missing key', input: { initial: [8, 3, 10, 1, 6, 14], ops: [{ op: 'search', arg: 7 }] } },
    ],
    random: () => ({ initial: randomDistinct(7, 1, 99), ops: [{ op: 'insert', arg: 1 + Math.floor(Math.random() * 99) }, { op: 'search', arg: 1 + Math.floor(Math.random() * 99) }] }),
    validate: ({ initial }) => uniqueCheck(initial),
    trace: ({ initial, ops }) => traceBstOps(initial, ops),
    View: BstView,
    legend: [{ mark: 'compare', label: 'Comparing' }, { mark: 'path', label: 'Path taken' }, { mark: 'found', label: 'Found / inserted' }, { mark: 'swap', label: 'Being deleted' }],
  },
  code: {
    pseudo: `function search(node, k)
  while node ≠ null do
    if k = node.key then return node              //@s-compare,s-found
    node ← (k < node.key) ? node.left : node.right  //@s-move
  return null                                     //@s-none

function insert(node, k)
  if node = null then return new Node(k)          //@i-create
  if k < node.key then node.left ← insert(node.left, k)    //@i-compare
  else if k > node.key then node.right ← insert(node.right, k)
  return node                                     //@i-dup

function delete(node, k)
  if node = null then return null                 //@d-none
  if k < node.key then node.left ← delete(node.left, k)    //@d-compare
  else if k > node.key then node.right ← delete(node.right, k)
  else
    if node.left = null then return node.right    //@d-one-child
    if node.right = null then return node.left
    s ← minimum(node.right)                       //@d-successor
    node.key ← s.key; node.right ← delete(node.right, s.key)   //@d-replace
  return node`,
    python: `class Node:
    def __init__(self, key):
        self.key, self.left, self.right = key, None, None


def search(node, key):
    while node is not None:
        if key == node.key:                      #@s-compare
            return node                          #@s-found
        node = node.left if key < node.key else node.right   #@s-move
    return None                                  #@s-none


def insert(node, key):
    if node is None:
        return Node(key)                         #@i-create
    if key < node.key:                           #@i-compare
        node.left = insert(node.left, key)
    elif key > node.key:
        node.right = insert(node.right, key)
    return node                                  #@i-dup


def delete(node, key):
    if node is None:
        return None                              #@d-none
    if key < node.key:                           #@d-compare
        node.left = delete(node.left, key)
    elif key > node.key:
        node.right = delete(node.right, key)
    else:
        if node.left is None:                    #@d-one-child
            return node.right
        if node.right is None:
            return node.left
        succ = node.right                        #@d-successor
        while succ.left is not None:
            succ = succ.left
        node.key = succ.key                      #@d-replace
        node.right = delete(node.right, succ.key)
    return node


def inorder(node):
    return inorder(node.left) + [node.key] + inorder(node.right) if node else []


root = None
for k in (50, 30, 70, 20, 40, 60, 80):
    root = insert(root, k)
root = delete(root, 50)
print(inorder(root), search(root, 60) is not None)`,
    cpp: `#include <iostream>
using namespace std;

struct Node {
    int key;
    Node *left = nullptr, *right = nullptr;
    Node(int k) : key(k) {}
};

Node* search(Node* node, int key) {
    while (node != nullptr) {
        if (key == node->key) return node;               //@s-compare,s-found
        node = key < node->key ? node->left : node->right;   //@s-move
    }
    return nullptr;                                      //@s-none
}

Node* insert(Node* node, int key) {
    if (node == nullptr) return new Node(key);           //@i-create
    if (key < node->key) node->left = insert(node->left, key);    //@i-compare
    else if (key > node->key) node->right = insert(node->right, key);
    return node;                                         //@i-dup
}

Node* remove(Node* node, int key) {
    if (node == nullptr) return nullptr;                 //@d-none
    if (key < node->key) node->left = remove(node->left, key);    //@d-compare
    else if (key > node->key) node->right = remove(node->right, key);
    else {
        if (node->left == nullptr) { Node* r = node->right; delete node; return r; }   //@d-one-child
        if (node->right == nullptr) { Node* l = node->left; delete node; return l; }
        Node* succ = node->right;                        //@d-successor
        while (succ->left != nullptr) succ = succ->left;
        node->key = succ->key;                           //@d-replace
        node->right = remove(node->right, succ->key);
    }
    return node;
}

void inorder(Node* n) {
    if (!n) return;
    inorder(n->left); cout << n->key << " "; inorder(n->right);
}

int main() {
    Node* root = nullptr;
    for (int k : {50, 30, 70, 20, 40, 60, 80}) root = insert(root, k);
    root = remove(root, 50);
    inorder(root);
    cout << boolalpha << (search(root, 60) != nullptr) << endl;
}`,
    java: `public class BST {
    static class Node {
        int key;
        Node left, right;
        Node(int key) { this.key = key; }
    }

    static Node search(Node node, int key) {
        while (node != null) {
            if (key == node.key) return node;                 //@s-compare,s-found
            node = key < node.key ? node.left : node.right;   //@s-move
        }
        return null;                                          //@s-none
    }

    static Node insert(Node node, int key) {
        if (node == null) return new Node(key);               //@i-create
        if (key < node.key) node.left = insert(node.left, key);       //@i-compare
        else if (key > node.key) node.right = insert(node.right, key);
        return node;                                          //@i-dup
    }

    static Node delete(Node node, int key) {
        if (node == null) return null;                        //@d-none
        if (key < node.key) node.left = delete(node.left, key);       //@d-compare
        else if (key > node.key) node.right = delete(node.right, key);
        else {
            if (node.left == null) return node.right;         //@d-one-child
            if (node.right == null) return node.left;
            Node succ = node.right;                           //@d-successor
            while (succ.left != null) succ = succ.left;
            node.key = succ.key;                              //@d-replace
            node.right = delete(node.right, succ.key);
        }
        return node;
    }

    static void inorder(Node n, StringBuilder sb) {
        if (n == null) return;
        inorder(n.left, sb); sb.append(n.key).append(' '); inorder(n.right, sb);
    }

    public static void main(String[] args) {
        Node root = null;
        for (int k : new int[]{50, 30, 70, 20, 40, 60, 80}) root = insert(root, k);
        root = delete(root, 50);
        StringBuilder sb = new StringBuilder();
        inorder(root, sb);
        System.out.println(sb + "" + (search(root, 60) != null));
    }
}`,
  },
  lineNotes: {
    's-compare': 'Is this the key we are looking for?',
    's-found': 'Found it.',
    's-move': 'The BST property tells us which single subtree could contain the key.',
    's-none': 'We fell off the tree: the key is not present.',
    'i-create': 'An empty spot: the new key becomes a leaf here.',
    'i-compare': 'Decide whether the new key belongs in the left or right subtree.',
    'i-dup': 'Equal keys are not inserted twice in this BST.',
    'd-none': 'The key is not in the tree, so nothing changes.',
    'd-compare': 'Walk towards the node to delete, exactly like a search.',
    'd-one-child': 'Zero or one child: replace the node by its only child (or nothing).',
    'd-successor': 'Two children: the in-order successor is the leftmost node of the right subtree.',
    'd-replace': 'Copy the successor\'s key here, then remove the successor from the right subtree.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: bstMisconceptions },
  practice: (rng) => [
    { id: 'bst-mcq-1', type: 'mcq', prompt: 'Inserting 10, 20, 30, 40, 50 (in that order) into an empty BST gives a tree of height…', options: ['2 (balanced)', '3', '5 (a chain)', '1'], answer: 2, explanation: 'Each key is larger than all previous ones, so every insert goes right: the tree is a linked list with 5 levels. Operations become O(n).', hint: 'Where does each new key go?' , check: (q) => treeHeight(traceBstOps([10, 20, 30, 40, 50], []).at(-1).state.root) === parseInt(q.options[q.answer], 10) },
    { id: 'bst-mcq-2', type: 'mcq', prompt: 'Which traversal of a BST outputs the keys in sorted order?', options: ['Preorder', 'Inorder', 'Postorder', 'Level order'], answer: 1, explanation: 'Inorder visits left subtree, node, right subtree — exactly ascending order by the BST property.', hint: 'Left < node < right.' },
    { id: 'bst-mcq-3', type: 'mcq', prompt: 'Deleting a node with TWO children: what replaces its key?', options: ['Its left child', 'Its parent', 'The smallest key in its right subtree', 'The largest key in its right subtree'], answer: 2, explanation: 'The in-order successor keeps the BST property: it is larger than everything on the left and smaller than everything else on the right.', hint: 'Which key comes right after it in sorted order?' },
    { id: 'bst-out-1', type: 'predict-output', prompt: 'Build a BST from 50, 30, 70, 20, 40, 60, 80, then delete 50. What is the new root?', options: ['40', '60', '70', '30'], answer: 1, explanation: '50 has two children; its in-order successor is 60 (leftmost in the right subtree), which takes its place.', hint: 'Find the smallest key in 50\'s right subtree.', check: () => traceBstOps([50, 30, 70, 20, 40, 60, 80], [{ op: 'delete', arg: 50 }]).at(-1).state.root.val === 60 },
    traceState({
      id: 'bst-trace-1', trace: (i) => traceBstOps(i.values, [{ op: 'delete', arg: i.del }]), input: { values: [45, 12, 67, 3, 25, 50, 90], del: 12 }, rng,
      randomInput: (r) => { const values = randomDistinct(7, 1, 99, r); return { values, del: pickOne(r, values.slice(1)) }; },
      pick: (s) => s.at(-1), select: (s) => inorderValues(s.state.root),
      prompt: (i) => `Insert ${i.values.join(', ')} into an empty BST, then delete ${i.del}. Type the inorder traversal of the result.`,
      explanation: (i) => `Inorder of a BST is always the sorted keys: ${i.values.filter((v) => v !== i.del).sort((a, b) => a - b).join(', ')}.`,
      hint: 'You don\'t need to draw the result — what does inorder always give?',
    }),
    predictNext({
      id: 'bst-next-1', trace: (i) => traceBstOps(i.initial, i.ops), input: { initial: [8, 3, 10, 1, 6], ops: [{ op: 'insert', arg: 7 }] }, rng,
      randomInput: (r) => { const [k, ...initial] = randomDistinct(7, 1, 99, r); return { initial, ops: [{ op: 'insert', arg: k }] }; },
      inputLabel: (i) => `BST from ${i.initial.join(', ')}; insert ${i.ops[0].arg}`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 0 && s.line === 'i-compare' ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: bstMisconceptions,
    }),
  ],
};

export const treeTraversals = {
  topicId: 'trees',
  subtopicId: 'tree-traversals',
  title: 'Tree Traversals',
  summary: 'Visit every node: inorder, preorder, postorder (depth-first) and level order (breadth-first).',
  content: {
    introduction: `A **traversal** visits every node of a tree exactly once. The order matters:

- **Inorder** (left, node, right) — sorted order for a BST.
- **Preorder** (node, left, right) — parents before children; used to copy or serialise a tree.
- **Postorder** (left, right, node) — children before parents; used to delete a tree or evaluate expressions.
- **Level order** — level by level from the root, using a **queue** (breadth-first).

The first three are **depth-first** and are written naturally with **recursion**; the call stack remembers where to return.`,
    motivation: 'Almost every tree algorithm is a traversal plus some work at each node: computing heights, sums, printing, serialising, evaluating expression trees, freeing memory. Choosing the right order is the key design decision.',
    realWorld: ['Inorder: printing a BST / database index in sorted order', 'Preorder: copying a tree, serialising to JSON/XML, file-system listings', 'Postorder: deleting a directory tree, evaluating arithmetic expression trees, computing folder sizes', 'Level order: printing an org chart level by level, shortest path in unweighted trees'],
    concepts: ['Depth-first vs breadth-first', 'Recursion and the call stack', 'Visit position (before, between, after the recursive calls)', 'Queue for level order', 'Each traversal is O(n)'],
    howItWorks: [
      'Inorder(n): if n is null return; Inorder(n.left); visit n; Inorder(n.right).',
      'Preorder(n): visit n; Preorder(n.left); Preorder(n.right).',
      'Postorder(n): Postorder(n.left); Postorder(n.right); visit n.',
      'Level order: put the root in a queue; repeatedly dequeue a node, visit it, enqueue its children.',
    ],
    complexity: {
      rows: [
        { label: 'Time (all four)', value: 'O(n)', note: 'Each node is visited once.' },
        { label: 'DFS space', value: 'O(h)', note: 'Recursion depth = tree height h (O(n) worst, O(log n) balanced).' },
        { label: 'Level-order space', value: 'O(w)', note: 'Queue holds up to one level: the maximum width w.' },
        { label: 'Visits', value: 'O(n)', note: 'Exactly n.' },
      ],
      properties: ['DFS: recursion / stack', 'BFS: queue'],
    },
    advantages: ['Simple recursive definitions', 'One framework covers sorting, copying, deleting and evaluating trees', 'Level order gives shortest distance from the root'],
    limitations: ['Deep (skewed) trees can overflow the recursion stack — use an explicit stack', 'Level order may need a lot of memory for very wide trees'],
    mistakes: [
      { mistake: 'Mixing up preorder and postorder.', fix: 'The name says where the node is visited relative to its children: PRE = before, POST = after, IN = in between.' },
      { mistake: 'Forgetting the null base case.', fix: 'Recursing on a null child must return immediately, otherwise the program crashes.' },
      { mistake: 'Using a stack for level order.', fix: 'A stack gives depth-first order. Level order needs a FIFO queue.' },
    ],
  },
  visual: {
    fields: [
      listField('values', 'Build BST from', { minLength: 1, maxLength: 10, min: 1, max: 99 }, 'Distinct values, inserted in this order'),
      selectField('order', 'Traversal', [
        { value: 'inorder', label: 'Inorder (left, node, right)' },
        { value: 'preorder', label: 'Preorder (node, left, right)' },
        { value: 'postorder', label: 'Postorder (left, right, node)' },
        { value: 'levelorder', label: 'Level order (breadth-first)' },
      ]),
    ],
    defaults: { values: [50, 30, 70, 20, 40, 60, 80], order: 'inorder' },
    presets: [
      { label: 'Balanced tree — inorder', input: { values: [50, 30, 70, 20, 40, 60, 80], order: 'inorder' } },
      { label: 'Balanced tree — preorder', input: { values: [50, 30, 70, 20, 40, 60, 80], order: 'preorder' } },
      { label: 'Balanced tree — postorder', input: { values: [50, 30, 70, 20, 40, 60, 80], order: 'postorder' } },
      { label: 'Balanced tree — level order', input: { values: [50, 30, 70, 20, 40, 60, 80], order: 'levelorder' } },
      { label: 'Uneven tree', input: { values: [8, 3, 10, 1, 6, 14, 4, 7, 13], order: 'inorder' } },
    ],
    random: () => ({ values: randomDistinct(7, 1, 99), order: ['inorder', 'preorder', 'postorder', 'levelorder'][Math.floor(Math.random() * 4)] }),
    validate: ({ values }) => uniqueCheck(values),
    trace: ({ values, order }) => traceTraversal(values, order),
    View: BstView,
    legend: [{ mark: 'active', label: 'Current call' }, { mark: 'frontier', label: 'About to recurse / queued' }, { mark: 'current', label: 'Being visited' }, { mark: 'visited', label: 'Visited' }],
  },
  code: {
    pseudo: `procedure inorder(n)
  if n = null then return               //@in-call
  inorder(n.left)                       //@in-left
  visit(n)                              //@in-visit
  inorder(n.right)                      //@in-right

procedure preorder(n)
  if n = null then return               //@pre-call
  visit(n)                              //@pre-visit
  preorder(n.left)                      //@pre-left
  preorder(n.right)                     //@pre-right

procedure postorder(n)
  if n = null then return               //@post-call
  postorder(n.left)                     //@post-left
  postorder(n.right)                    //@post-right
  visit(n)                              //@post-visit

procedure levelOrder(root)
  Q ← queue containing root             //@lvl-init
  while Q not empty do
    n ← dequeue(Q); visit(n)            //@lvl-visit
    enqueue the non-null children of n  //@lvl-enqueue`,
    python: `from collections import deque


class Node:
    def __init__(self, key, left=None, right=None):
        self.key, self.left, self.right = key, left, right


def inorder(n, out):
    if n is None:                 #@in-call
        return
    inorder(n.left, out)          #@in-left
    out.append(n.key)             #@in-visit
    inorder(n.right, out)         #@in-right


def preorder(n, out):
    if n is None:                 #@pre-call
        return
    out.append(n.key)             #@pre-visit
    preorder(n.left, out)         #@pre-left
    preorder(n.right, out)        #@pre-right


def postorder(n, out):
    if n is None:                 #@post-call
        return
    postorder(n.left, out)        #@post-left
    postorder(n.right, out)       #@post-right
    out.append(n.key)             #@post-visit


def level_order(root):
    out, q = [], deque([root] if root else [])   #@lvl-init
    while q:
        n = q.popleft()
        out.append(n.key)                         #@lvl-visit
        for child in (n.left, n.right):
            if child:
                q.append(child)                   #@lvl-enqueue
    return out


root = Node(50, Node(30, Node(20), Node(40)), Node(70, Node(60), Node(80)))
for f in (inorder, preorder, postorder):
    out = []
    f(root, out)
    print(f.__name__, out)
print("level_order", level_order(root))`,
    cpp: `#include <iostream>
#include <queue>
#include <vector>
using namespace std;

struct Node {
    int key;
    Node *left, *right;
    Node(int k, Node* l = nullptr, Node* r = nullptr) : key(k), left(l), right(r) {}
};

void inorder(Node* n, vector<int>& out) {
    if (!n) return;                 //@in-call
    inorder(n->left, out);          //@in-left
    out.push_back(n->key);          //@in-visit
    inorder(n->right, out);         //@in-right
}

void preorder(Node* n, vector<int>& out) {
    if (!n) return;                 //@pre-call
    out.push_back(n->key);          //@pre-visit
    preorder(n->left, out);         //@pre-left
    preorder(n->right, out);        //@pre-right
}

void postorder(Node* n, vector<int>& out) {
    if (!n) return;                 //@post-call
    postorder(n->left, out);        //@post-left
    postorder(n->right, out);       //@post-right
    out.push_back(n->key);          //@post-visit
}

vector<int> levelOrder(Node* root) {
    vector<int> out;
    queue<Node*> q;
    if (root) q.push(root);         //@lvl-init
    while (!q.empty()) {
        Node* n = q.front(); q.pop();
        out.push_back(n->key);      //@lvl-visit
        if (n->left) q.push(n->left);     //@lvl-enqueue
        if (n->right) q.push(n->right);   //@lvl-enqueue
    }
    return out;
}

int main() {
    Node* root = new Node(50, new Node(30, new Node(20), new Node(40)), new Node(70, new Node(60), new Node(80)));
    vector<int> a, b, c;
    inorder(root, a); preorder(root, b); postorder(root, c);
    for (auto* v : {&a, &b, &c}) { for (int x : *v) cout << x << " "; cout << "\\n"; }
    for (int x : levelOrder(root)) cout << x << " ";
    cout << endl;
}`,
    java: `import java.util.*;

public class Traversals {
    static class Node {
        int key; Node left, right;
        Node(int key, Node left, Node right) { this.key = key; this.left = left; this.right = right; }
        Node(int key) { this(key, null, null); }
    }

    static void inorder(Node n, List<Integer> out) {
        if (n == null) return;          //@in-call
        inorder(n.left, out);           //@in-left
        out.add(n.key);                 //@in-visit
        inorder(n.right, out);          //@in-right
    }

    static void preorder(Node n, List<Integer> out) {
        if (n == null) return;          //@pre-call
        out.add(n.key);                 //@pre-visit
        preorder(n.left, out);          //@pre-left
        preorder(n.right, out);         //@pre-right
    }

    static void postorder(Node n, List<Integer> out) {
        if (n == null) return;          //@post-call
        postorder(n.left, out);         //@post-left
        postorder(n.right, out);        //@post-right
        out.add(n.key);                 //@post-visit
    }

    static List<Integer> levelOrder(Node root) {
        List<Integer> out = new ArrayList<>();
        Deque<Node> q = new ArrayDeque<>();
        if (root != null) q.add(root);  //@lvl-init
        while (!q.isEmpty()) {
            Node n = q.poll();
            out.add(n.key);             //@lvl-visit
            if (n.left != null) q.add(n.left);     //@lvl-enqueue
            if (n.right != null) q.add(n.right);   //@lvl-enqueue
        }
        return out;
    }

    public static void main(String[] args) {
        Node root = new Node(50, new Node(30, new Node(20), new Node(40)), new Node(70, new Node(60), new Node(80)));
        List<Integer> a = new ArrayList<>(), b = new ArrayList<>(), c = new ArrayList<>();
        inorder(root, a); preorder(root, b); postorder(root, c);
        System.out.println(a + " " + b + " " + c + " " + levelOrder(root));
    }
}`,
  },
  lineNotes: {
    'in-call': 'A call starts (or returns immediately for an empty subtree).',
    'in-left': 'Inorder goes left first…',
    'in-visit': '…then visits the node (between the two recursive calls)…',
    'in-right': '…then goes right.',
    'pre-call': 'A call starts (or returns immediately for an empty subtree).',
    'pre-visit': 'Preorder visits the node BEFORE its children.',
    'pre-left': 'Then the whole left subtree…',
    'pre-right': '…then the whole right subtree.',
    'post-call': 'A call starts (or returns immediately for an empty subtree).',
    'post-left': 'Postorder handles the left subtree first…',
    'post-right': '…then the right subtree…',
    'post-visit': '…and visits the node LAST, after both children.',
    'lvl-init': 'Breadth-first: begin with only the root in the queue.',
    'lvl-visit': 'Take the oldest node from the queue and visit it.',
    'lvl-enqueue': 'Its children join the back of the queue, so the next level is visited after this one.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: (ctx) => (ctx.input.order === 'levelorder' ? [] : traversalMisconceptions(ctx)), usePastSteps: false },
  practice: (rng) => {
    // One random tree for both tracing questions (they refer to the same tree).
    const tree = rng ? randomDistinct(7, 10, 99, rng) : [50, 30, 70, 20, 40, 60, 80];
    const out = (order) => traceTraversal(tree, order).at(-1).state.lists[1].items;
    const label = tree.join(', ');
    return [
      { id: 'trav-mcq-1', type: 'mcq', prompt: 'Which traversal would you use to delete every node of a tree safely (children before parent)?', options: ['Preorder', 'Inorder', 'Postorder', 'Level order'], answer: 2, explanation: 'Postorder visits both children before the node, so a node is only freed after its subtrees.', hint: 'You must not free a parent while you still need its child pointers.' },
      { id: 'trav-mcq-2', type: 'mcq', prompt: 'Level-order traversal is implemented with which data structure?', options: ['Stack', 'Queue', 'Hash table', 'Priority queue'], answer: 1, explanation: 'Nodes must be visited in the order they were discovered, level by level — FIFO.', hint: 'Breadth-first.' },
      { id: 'trav-trace-1', type: 'trace', prompt: `BST built from ${label}. Type its PREORDER traversal.`, answer: out('preorder'), explanation: `Node, then left subtree, then right subtree: ${out('preorder').join(', ')}.`, hint: 'Root first. Draw the tree by inserting the values in the given order.' },
      { id: 'trav-trace-2', type: 'trace', prompt: `Same tree (${label}). Type its POSTORDER traversal.`, answer: out('postorder'), explanation: `Left subtree, right subtree, then node: ${out('postorder').join(', ')}.`, hint: 'The root comes last.' },
      predictNext({
        id: 'trav-next-1', trace: (i) => traceTraversal(i.values, i.order), input: { values: [4, 2, 6, 1, 3], order: 'inorder' }, rng,
        randomInput: (r) => ({ values: randomDistinct(6, 1, 50, r), order: pickOne(r, ['inorder', 'preorder', 'postorder']) }),
        inputLabel: (i) => `BST from ${i.values.join(', ')}, ${i.order}`,
        stateLabel: (cur) => `Output so far: [${cur.state.lists[1].items.join(', ')}]; call stack: [${cur.state.lists[0].items.join(', ')}].`,
        // Ask about visits and recursive calls (the order-defining moments), not about returns.
        pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 0 && s.vars.node !== undefined && steps[k + 1]?.line && !steps[k + 1].message.includes('is finished') ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
        misconceptions: traversalMisconceptions,
        usePastSteps: false, // earlier visits have shorter output lists — too easy to rule out
      }),
      { id: 'trav-err-1', type: 'find-error', prompt: 'This is supposed to be an INORDER traversal but prints the root first. Which line is in the wrong place?', code: `def inorder(n, out):
    if n is None:
        return
    out.append(n.key)
    inorder(n.left, out)
    inorder(n.right, out)`, options: ['if n is None:', 'out.append(n.key) — it must come after inorder(n.left)', 'inorder(n.left, out)', 'inorder(n.right, out)'], answer: 1, explanation: 'Visiting before the left subtree makes this PREorder. For inorder, visit between the two recursive calls.', hint: 'Where does "in" order visit the node?' },
    ];
  },
};

export default [bst, treeTraversals];
