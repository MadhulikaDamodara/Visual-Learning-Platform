import { traceTreeProperties } from '../algorithms/binaryTree';
import { BstView } from '../engine/views/StructureViews';
import { levelOrderField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const lo = (v) => `[${v.map((x) => x ?? 'null').join(', ')}]`;
function randomLevelOrder(r, n = 9) {
  const values = [randInt(r, 1, 9)];
  for (let i = 1; i < n; i++) values.push(r() < 0.3 ? null : randInt(r, 1, 9));
  return values;
}
function btMisconceptions({ next }) {
  const out = [];
  if (next.line === 'combine') {
    const { node, hl, hr, height } = next.vars;
    out.push(`${node}: left height ${hl}, right height ${hr}, so height = 1 + max(${hl}, ${hr}) = ${height - 1}.`);       // forgets the node itself
    if (hl + hr + 1 !== height) out.push(`${node}: left height ${hl}, right height ${hr}, so height = 1 + max(${hl}, ${hr}) = ${hl + hr + 1}.`); // adds the subtrees (size thinking)
  }
  if (next.line === 'leaf') {
    const { node, leaves } = next.vars;
    out.push(`${node} has no children: it is a leaf, height 0. Leaves so far: ${leaves}.`);   // counts edges instead of levels
    if (leaves > 1) out.push(`${node} has no children: it is a leaf, height 1. Leaves so far: ${leaves - 1}.`);
  }
  return out;
}

export const binaryTree = {
  topicId: 'trees',
  subtopicId: 'binary-tree',
  title: 'Binary Trees: Structure, Height, Size and Leaves',
  summary: 'Build a binary tree from level order and compute its height, size and leaves with one post-order pass.',
  content: {
    introduction: `A **binary tree** is a set of **nodes** in which every node has at most two children, **left** and **right**. The top node is the **root**; nodes without children are **leaves**; the others are **internal** nodes. Unlike a binary search tree, the values follow **no ordering rule**.

Terms you need:

- **depth** of a node: the number of edges from the root down to it;
- **height** of a tree: the number of levels (a single node has height 1, an empty tree 0) — some books count edges instead, giving one less;
- **size**: the number of nodes.

Trees are often written in **level order** (breadth-first, left to right) with **null** marking a missing child: [1, 2, 3, null, 5] means 1 is the root, 2 and 3 are its children, 2 has only a right child 5.

Most tree properties are computed **recursively**: a node’s height is **1 + max(height(left), height(right))**, so children must be processed first — a **post-order** traversal.`,
    motivation: 'Binary trees are the shape behind BSTs, heaps, expression trees, Huffman codes and decision trees. Computing height and size recursively is the template for almost every tree algorithm (balance checks, diameters, path sums).',
    realWorld: ['Expression trees in compilers and calculators', 'File-system and organisation hierarchies (binary form)', 'Huffman coding trees', 'Decision trees in machine learning', 'Tournament brackets'],
    concepts: ['Root, parent, child, leaf, internal node', 'Depth vs height (levels vs edges)', 'Level-order representation with nulls', 'Recursive definition of a tree', 'Post-order: children before the parent', 'Full, complete and perfect trees'],
    howItWorks: ['Build: take values in level order; each node takes the next two values as its left and right child (null = none).', 'Visit nodes in post-order (left subtree, right subtree, node).', 'A leaf has height 1; any other node has height 1 + max(left height, right height).', 'Count every node for the size and every node without children as a leaf.'],
    complexity: {
      rows: [
        { label: 'Build from level order', value: 'O(n)', note: 'Each position is read once.' },
        { label: 'Height / size / leaves', value: 'O(n)', note: 'Every node is visited once.' },
        { label: 'Recursion depth', value: 'O(h)', note: 'h = height: O(log n) when balanced, O(n) for a chain.' },
      ],
      properties: ['Recursive structure', 'At most 2ᵈ nodes at depth d', 'A tree of height h has at most 2ʰ − 1 nodes'],
    },
    advantages: ['Natural for hierarchical and recursive data', 'Simple recursive algorithms', 'Basis for BSTs, heaps and tries'],
    limitations: ['No ordering: searching a plain binary tree is O(n)', 'Unbalanced trees degrade to chains', 'Pointer-based storage has memory overhead'],
    mistakes: [
      { mistake: 'Mixing up height in levels and in edges.', fix: 'State the convention: here a single node has height 1 (levels).' },
      { mistake: 'Computing a node’s height before its children’s.', fix: 'Height needs both subtrees first: use post-order.' },
      { mistake: 'Assuming a binary tree is ordered like a BST.', fix: 'Only BSTs keep left < node < right.' },
    ],
  },
  visual: {
    fields: [levelOrderField('values', 'Tree in level order', { maxLength: 15 })],
    defaults: { values: [1, 2, 3, 4, 5, null, 6, null, null, 7] },
    presets: [
      { label: 'Mixed tree [1, 2, 3, 4, 5, null, 6, null, null, 7]', input: { values: [1, 2, 3, 4, 5, null, 6, null, null, 7] } },
      { label: 'Perfect tree of height 3', input: { values: [1, 2, 3, 4, 5, 6, 7] } },
      { label: 'Chain (worst case height)', input: { values: [1, 2, null, 3, null, 4] } },
      { label: 'Repeated values are fine', input: { values: [5, 5, 5, null, 5] } },
    ],
    random: () => ({ values: randomLevelOrder(Math.random) }),
    trace: ({ values }) => traceTreeProperties(values),
    View: BstView,
    legend: [{ mark: 'found', label: 'Leaf / root at the end' }, { mark: 'active', label: 'Node being computed' }, { mark: 'compare', label: 'Its children' }],
  },
  code: {
    pseudo: `build the tree from the level-order list            //@init
function height(node)
  if node = null then return 0                         //@empty
  hl ← height(node.left); hr ← height(node.right)
  if hl = 0 and hr = 0 then count a leaf               //@leaf
  return 1 + max(hl, hr)                               //@combine
height(root), size and leaves are now known            //@done`,
    python: `from collections import deque


class Node:
    def __init__(self, val):
        self.val, self.left, self.right = val, None, None


def build(values):
    if not values:
        return None
    nodes = [None if v is None else Node(v) for v in values]
    kids = deque(nodes[1:])
    for node in nodes:
        if node is None:
            continue
        if kids:
            node.left = kids.popleft()
        if kids:
            node.right = kids.popleft()
    return nodes[0]                                    #@init


def props(node):
    """Return (height, size, leaves)."""
    if node is None:
        return 0, 0, 0                                 #@empty
    hl, sl, ll = props(node.left)
    hr, sr, lr = props(node.right)
    if node.left is None and node.right is None:
        return 1, 1, 1                                 #@leaf
    return 1 + max(hl, hr), 1 + sl + sr, ll + lr       #@combine


print(props(build([1, 2, 3, 4, 5, None, 6, None, None, 7])))   #@done`,
    cpp: `#include <algorithm>
#include <iostream>
#include <optional>
#include <queue>
#include <vector>
using namespace std;

struct Node { int val; Node* left = nullptr; Node* right = nullptr; };
struct Props { int height, size, leaves; };

Node* build(const vector<optional<int>>& v) {
    if (v.empty()) return nullptr;
    vector<Node*> nodes;
    for (auto& x : v) nodes.push_back(x ? new Node{*x} : nullptr);
    size_t k = 1;
    for (Node* n : nodes) {
        if (!n) continue;
        if (k < nodes.size()) n->left = nodes[k++];
        if (k < nodes.size()) n->right = nodes[k++];
    }
    return nodes[0];                                                   //@init
}

Props props(Node* n) {
    if (!n) return {0, 0, 0};                                          //@empty
    Props l = props(n->left), r = props(n->right);
    if (!n->left && !n->right) return {1, 1, 1};                       //@leaf
    return {1 + max(l.height, r.height), 1 + l.size + r.size, l.leaves + r.leaves};   //@combine
}

int main() {
    Props p = props(build({1, 2, 3, 4, 5, nullopt, 6, nullopt, nullopt, 7}));
    cout << p.height << " " << p.size << " " << p.leaves << endl;      //@done
}`,
    java: `import java.util.*;

public class BinaryTreeProps {
    static class Node { int val; Node left, right; Node(int v) { val = v; } }

    static Node build(Integer[] values) {
        if (values.length == 0) return null;
        Node[] nodes = new Node[values.length];
        for (int i = 0; i < values.length; i++) nodes[i] = values[i] == null ? null : new Node(values[i]);
        int k = 1;
        for (Node n : nodes) {
            if (n == null) continue;
            if (k < nodes.length) n.left = nodes[k++];
            if (k < nodes.length) n.right = nodes[k++];
        }
        return nodes[0];                                                   //@init
    }

    /** Returns {height, size, leaves}. */
    static int[] props(Node n) {
        if (n == null) return new int[] {0, 0, 0};                         //@empty
        int[] l = props(n.left), r = props(n.right);
        if (n.left == null && n.right == null) return new int[] {1, 1, 1}; //@leaf
        return new int[] {1 + Math.max(l[0], r[0]), 1 + l[1] + r[1], l[2] + r[2]};   //@combine
    }

    public static void main(String[] args) {
        int[] p = props(build(new Integer[] {1, 2, 3, 4, 5, null, 6, null, null, 7}));
        System.out.println(Arrays.toString(p));                             //@done
    }
}`,
  },
  lineNotes: {
    init: 'Level order: each node takes the next two positions as its children.',
    empty: 'An empty subtree has height 0 and no nodes.',
    leaf: 'No children: height 1, and one more leaf.',
    combine: 'Both subtrees are finished, so the node’s height is one more than the taller one.',
    done: 'The root’s height is the tree’s height.',
  },
  predict: { misconceptions: btMisconceptions },
  practice: (rng) => [
    { id: 'btree-mcq-1', type: 'mcq', prompt: 'With height counted in levels (a single node has height 1), at most how many nodes does a binary tree of height 4 have?', options: ['8', '15', '16', '31'], answer: 1, explanation: '1 + 2 + 4 + 8 = 2⁴ − 1 = 15.', hint: 'Each level can hold twice as many nodes as the one above.' },
    { id: 'btree-mcq-2', type: 'mcq', prompt: 'Why is height computed in post-order?', options: ['Post-order is faster', 'A node’s height needs both children’s heights first', 'Pre-order would visit nodes twice', 'It does not matter'], answer: 1, explanation: 'height(node) = 1 + max(height(left), height(right)) uses results from the children.', hint: 'What does the formula read?' },
    { id: 'btree-mcq-3', type: 'mcq', prompt: 'How many leaves does [1, 2, 3, 4, 5, null, 6, null, null, 7] have?', options: ['2', '3', '4', '5'], answer: 1, explanation: '4, 7 and 6 have no children (5 has the left child 7).', hint: 'Draw the tree level by level.', check: () => traceTreeProperties([1, 2, 3, 4, 5, null, 6, null, null, 7]).at(-1).vars.leaves === 3 },
    traceState({
      id: 'btree-trace-1', trace: (i) => traceTreeProperties(i.values), input: { values: [1, 2, 3, null, 4, 5, null, 6] }, rng,
      randomInput: (r) => ({ values: randomLevelOrder(r) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.height, s.vars.size, s.vars.leaves],
      prompt: (i) => `The binary tree ${lo(i.values)} (level order, null = no child). Type its height (in levels), size and number of leaves.`,
      explanation: (i) => { const v = traceTreeProperties(i.values).at(-1).vars; return `Height ${v.height}, ${v.size} nodes, ${v.leaves} leaves.`; },
      hint: 'Draw it level by level; each node takes the next two positions as its children.',
    }),
    predictNext({
      id: 'btree-next-1', trace: (i) => traceTreeProperties(i.values), input: { values: [1, 2, 3, 4, 5, null, 6, null, null, 7] }, rng,
      randomInput: (r) => ({ values: randomLevelOrder(r) }),
      inputLabel: (i) => `tree ${lo(i.values)} in level order, post-order height computation`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k >= 2 && ['leaf', 'combine'].includes(steps[k + 1]?.line) && steps[k + 1] !== steps.at(-1) ? k : -1)).filter((k) => k >= 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: btMisconceptions,
    }),
    { id: 'btree-err-1', type: 'find-error', prompt: 'This height function returns one less than the number of levels for every non-empty tree. Which line is wrong?', code: `def height(node):
    if node is None:
        return 0
    return max(height(node.left), height(node.right))`, options: ['def height(node):', 'if node is None:', 'return 0', 'return max(height(node.left), height(node.right))'], answer: 3, explanation: 'It never counts the node itself, so every tree gets height 0. Return 1 + max(…).', hint: 'Where is the current node counted?' },
  ],
};

export default [binaryTree];
