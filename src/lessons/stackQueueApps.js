import { PREC, traceInfixToPostfix, traceJosephus, traceNextGreater, traceSlidingMax } from '../algorithms/stackQueueApps';
import ArrayView from '../engine/views/ArrayView';
import { GraphView, StringView } from '../engine/views/StructureViews';
import { intField, listField, textField } from '../engine/fields';
import { randomInts } from '../engine/inputs';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const list = (a) => `[${a.join(', ')}]`;

// ── Circular linked list: Josephus ──────────────────────────────────────────
function josephusMisconceptions({ cur, next, input }) {
  if (next.line !== 'eliminate') return [];
  const nxt = Object.fromEntries(cur.state.edges.map(([u, v]) => [u, v]));
  const pred = Object.fromEntries(cur.state.edges.map(([u, v]) => [v, u]));
  const start = cur.line === 'init' ? 0 : cur.vars.resume;
  const walk = (steps) => { let v = start; for (let q = 0; q < steps; q++) v = nxt[v]; return v; };
  // the real victim is k − 1 links after the start: counting one too far or one too few are the classic slips
  const wrong = [walk(input.k), input.k >= 2 ? walk(input.k - 2) : null].filter((v) => v !== null && v !== next.vars.victim && nxt[v] !== undefined);
  return [...new Set(wrong)].map((v) => `Count ${input.k}: person ${v} is removed — the link ${pred[v]} → ${nxt[v]} now skips it. Counting continues at ${nxt[v]}.`);
}

export const circularList = {
  topicId: 'linked-lists',
  subtopicId: 'circular-linked-list',
  title: 'Circular Linked List (and the Josephus Problem)',
  summary: 'The last node points back to the first, so a traversal can go round and round — perfect for turn-taking and elimination games.',
  content: {
    introduction: `In a **circular linked list** the last node’s next pointer does not hold null — it points back to the **first** node. There is no natural end: from any node, following next pointers eventually returns to it.

Consequences:

- traversal must stop when it comes back to the starting node (not at null);
- a pointer to the **last** node gives O(1) access to both the last and the first node (last.next);
- deleting a node still means re-linking its predecessor: **prev.next = node.next**.

A classic use is the **Josephus problem**: n people stand in a circle; counting starts at person 0 and every k-th person is removed, until one survivor remains. On a circular list each removal walks k − 1 links and re-links one pointer, so the whole game costs O(n · k). (A recurrence, J(n) = (J(n − 1) + k) mod n, gives the survivor in O(n) — the tests use it to check the simulation.)`,
    motivation: 'Round-robin scheduling, turn-based games, music playlists on repeat and circular buffers all cycle through items forever. A circular list models "the next one after the last is the first" without special cases.',
    realWorld: ['Round-robin CPU scheduling', 'Turn order in multiplayer games', 'Playlists and slideshows on repeat', 'Circular buffers in audio and networking', 'The Josephus counting-out game'],
    concepts: ['last.next = first', 'Traversal stops back at the start', 'Pointer to the last node', 'Deletion by re-linking the predecessor', 'Josephus problem', 'O(n · k) simulation vs O(n) recurrence'],
    howItWorks: ['Link people 0 → 1 → … → n − 1 → 0.', 'Keep a pointer prev to the node before the counting start.', 'Move prev forward k − 1 times; the node after it is removed: prev.next = prev.next.next.', 'Repeat until a node points to itself — the survivor.'],
    complexity: {
      rows: [
        { label: 'Josephus simulation', value: 'O(n · k)', note: 'n − 1 removals, each walking k − 1 links.' },
        { label: 'Insert after a known node / delete with its predecessor', value: 'O(1)', note: 'Re-link one or two pointers.' },
        { label: 'Space', value: 'O(n)', note: 'One node per element.' },
      ],
      properties: ['No null at the end', 'Any node can act as the start', 'Recurrence J(n) = (J(n − 1) + k) mod n'],
    },
    advantages: ['Natural for cyclic processes', 'O(1) access to first and last with one pointer', 'No special case at the end of the list'],
    limitations: ['Careless traversal loops forever', 'Still O(n) to reach the i-th node', 'Harder to debug than a linear list'],
    mistakes: [
      { mistake: 'Stopping a traversal at null.', fix: 'There is no null: stop when you are back at the starting node.' },
      { mistake: 'Counting k steps instead of k − 1 before removing.', fix: 'You need the PREDECESSOR of the k-th node to re-link it.' },
      { mistake: 'Forgetting the case of a single node (node.next = node).', fix: 'Handle it explicitly when inserting and deleting.' },
    ],
  },
  visual: {
    fields: [intField('n', 'People (n)', { min: 2, max: 10 }), intField('k', 'Remove every k-th', { min: 1, max: 6 })],
    defaults: { n: 7, k: 3 },
    presets: [
      { label: 'n = 7, k = 3', input: { n: 7, k: 3 } },
      { label: 'Every second person (k = 2)', input: { n: 8, k: 2 } },
      { label: 'k = 1: removed in order', input: { n: 5, k: 1 } },
      { label: 'k larger than half the circle', input: { n: 6, k: 5 } },
    ],
    random: () => ({ n: 5 + Math.floor(Math.random() * 5), k: 2 + Math.floor(Math.random() * 3) }),
    trace: ({ n, k }) => traceJosephus(n, k),
    View: GraphView,
    legend: [{ mark: 'compare', label: 'Just removed' }, { mark: 'active', label: 'Predecessor re-linked' }, { mark: 'eliminated', label: 'Out' }, { mark: 'found', label: 'Survivor' }],
  },
  code: {
    pseudo: `link 0 → 1 → … → n − 1 → 0; prev ← node n − 1       //@init
while prev.next ≠ prev do
  move prev forward k − 1 times
  remove prev.next: prev.next ← prev.next.next          //@eliminate
return prev (the survivor)                             //@done`,
    python: `class Node:
    def __init__(self, val):
        self.val, self.next = val, None


def josephus(n, k):
    nodes = [Node(i) for i in range(n)]
    for i in range(n):
        nodes[i].next = nodes[(i + 1) % n]             #@init
    prev, order = nodes[-1], []
    while prev.next is not prev:
        for _ in range(k - 1):
            prev = prev.next
        order.append(prev.next.val)
        prev.next = prev.next.next                     #@eliminate
    return prev.val, order                             #@done


print(josephus(7, 3))`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

struct Node { int val; Node* next; };

int main() {
    int n = 7, k = 3;
    vector<Node> nodes(n);
    for (int i = 0; i < n; i++) nodes[i] = {i, &nodes[(i + 1) % n]};   //@init
    Node* prev = &nodes[n - 1];
    while (prev->next != prev) {
        for (int s = 1; s < k; s++) prev = prev->next;
        cout << prev->next->val << " ";
        prev->next = prev->next->next;                                 //@eliminate
    }
    cout << "| " << prev->val << endl;                                 //@done
}`,
    java: `import java.util.*;

public class Josephus {
    static class Node { int val; Node next; Node(int v) { val = v; } }

    public static void main(String[] args) {
        int n = 7, k = 3;
        Node[] nodes = new Node[n];
        for (int i = 0; i < n; i++) nodes[i] = new Node(i);
        for (int i = 0; i < n; i++) nodes[i].next = nodes[(i + 1) % n];  //@init
        Node prev = nodes[n - 1];
        List<Integer> order = new ArrayList<>();
        while (prev.next != prev) {
            for (int s = 1; s < k; s++) prev = prev.next;
            order.add(prev.next.val);
            prev.next = prev.next.next;                                  //@eliminate
        }
        System.out.println(order + " " + prev.val);                      //@done
    }
}`,
  },
  lineNotes: {
    init: 'The last node links back to the first: a circle.',
    eliminate: 'Walk to the node before the k-th and skip over the k-th.',
    done: 'A node that points to itself is the only one left.',
  },
  predict: { misconceptions: josephusMisconceptions },
  practice: (rng) => [
    { id: 'circ-mcq-1', type: 'mcq', prompt: 'How do you know a traversal of a circular list is finished?', options: ['When next is null', 'When you are back at the node you started from', 'After n − 1 steps always', 'When next.next is null'], answer: 1, explanation: 'There is no null in a circular list.', hint: 'What does the last node point to?' },
    { id: 'circ-mcq-2', type: 'mcq', prompt: 'n = 7 people, every 3rd is removed (counting from person 0). Who survives?', options: ['0', '2', '3', '6'], answer: 2, explanation: 'Removal order 2, 5, 1, 6, 4, 0 — person 3 survives (J(7, 3) = 3).', hint: 'Run the default example.', check: () => traceJosephus(7, 3).at(-1).vars.survivor === 3 },
    { id: 'circ-mcq-3', type: 'mcq', prompt: 'You keep a single pointer to the LAST node of a circular list. How fast can you reach the first node?', options: ['O(1): it is last.next', 'O(n)', 'O(log n)', 'Impossible'], answer: 0, explanation: 'last.next is the first node — both ends in O(1).', hint: 'Where does the last node point?' },
    traceState({
      id: 'circ-trace-1', trace: (i) => traceJosephus(i.n, i.k), input: { n: 6, k: 2 }, rng,
      randomInput: (r) => ({ n: randInt(r, 4, 8), k: randInt(r, 2, 4) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.order,
      prompt: (i) => `${i.n} people (0–${i.n - 1}) in a circle; counting starts at 0 and every ${i.k === 2 ? 'second' : `${i.k}th`} person is removed. Type the removal order.`,
      explanation: (i) => `${list(traceJosephus(i.n, i.k).at(-1).vars.order)}; survivor ${traceJosephus(i.n, i.k).at(-1).vars.survivor}.`,
      hint: 'Count k, remove, and keep counting from the next person.',
    }),
    predictNext({
      id: 'circ-next-1', trace: (i) => traceJosephus(i.n, i.k), input: { n: 7, k: 3 }, rng,
      randomInput: (r) => ({ n: randInt(r, 5, 9), k: randInt(r, 2, 4) }),
      inputLabel: (i) => `${i.n} people, every ${i.k}th removed`,
      stateLabel: (cur) => `Removed so far: ${cur.state.lists[0].items.join(', ') || 'nobody'}.`,
      pickIndex: after(['eliminate']),
      misconceptions: josephusMisconceptions,
    }),
    { id: 'circ-err-1', type: 'find-error', prompt: 'This traversal of a circular list never ends. Which line is wrong?', code: `node = head
while node is not None:
    print(node.val)
    node = node.next`, options: ['node = head', 'while node is not None:', 'print(node.val)', 'node = node.next'], answer: 1, explanation: 'In a circular list next is never None. Print head first, then loop while node is not head.', hint: 'Does a circular list contain None?' },
  ],
};

// ── Monotonic stack: next greater element ───────────────────────────────────
function ngeMisconceptions({ cur, next, input }) {
  const a = input.array;
  const stack = cur.state.rows[1].values;
  if (next.line === 'resolve' && stack.length > 1) {
    const { i } = next.vars;
    const j = stack[0];
    if (j !== next.vars.j && a[i] > a[j]) return [`a[${i}] = ${a[i]} > a[${j}] = ${a[j]}: the next greater element of index ${j} is ${a[i]}. Pop ${j}.`];   // pops from the bottom
  }
  if (next.line === 'push' && stack.length) {
    const { i } = next.vars;
    const top = stack.at(-1);
    return [`a[${i}] = ${a[i]} > a[${top}] = ${a[top]}: the next greater element of index ${top} is ${a[i]}. Pop ${top}.`];   // pops without comparing
  }
  return [];
}

export const monotonicStack = {
  topicId: 'stack',
  subtopicId: 'applications',
  title: 'Stack Applications: Next Greater Element (Monotonic Stack)',
  summary: 'Keep a stack whose values only decrease; every new element resolves the waiting smaller ones in O(n) total.',
  content: {
    introduction: `Besides undo histories, function calls and bracket matching (see *Balanced Parentheses*), stacks solve a whole family of "nearest" problems with a **monotonic stack** — a stack whose values are always sorted.

**Next greater element**: for every element, find the first element to its right that is larger (−1 if none). Brute force checks everything to the right: O(n²).

With a stack of **indices still waiting** for their answer:

- read a[i]; while the top waits for something smaller than a[i], **a[i] is its answer** — pop it;
- push i (it now waits too);
- whatever is left at the end has no greater element: −1.

The waiting values are always **decreasing** from bottom to top (a larger value would have resolved them). Each index is pushed once and popped at most once, so the total work is **O(n)** even though the inner loop can pop several at a time.`,
    motivation: 'Monotonic stacks answer "nearest larger/smaller" questions — stock spans, daily temperatures, largest rectangle in a histogram, trapping rain water — in linear time. They are among the most useful patterns in technical interviews.',
    realWorld: ['Stock span: how many days the price was lower', 'Daily temperatures: days until a warmer day', 'Largest rectangle in a histogram', 'Trapping rain water', 'Undo/redo, call stacks and expression parsing (classic stack uses)'],
    concepts: ['LIFO', 'Monotonic (sorted) stack', 'Storing indices, not values', 'Amortised O(n): each index pushed and popped once', 'Resolving waiting elements', 'Sentinel answer −1'],
    howItWorks: ['For i = 0 … n − 1: while the stack is not empty and a[top] < a[i], set answer[top] = a[i] and pop.', 'Push i.', 'After the loop, every index still on the stack gets −1.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n)', note: 'n pushes and at most n pops in total.' },
        { label: 'Extra space', value: 'O(n)', note: 'The stack (e.g. a decreasing array keeps everything).' },
        { label: 'Brute force', value: 'O(n²)', note: 'Scan to the right of every element.' },
      ],
      properties: ['Amortised analysis', 'Stack values stay decreasing', 'Works with indices so answers can be placed'],
    },
    advantages: ['Linear time', 'Short code', 'Generalises to previous/next smaller or greater'],
    limitations: ['Needs the whole array (offline)', 'Circular arrays need two passes', 'Equal values need a clear rule (< or ≤)'],
    mistakes: [
      { mistake: 'Pushing values instead of indices.', fix: 'You need the index to know WHERE to write the answer.' },
      { mistake: 'Using ≤ when "strictly greater" is asked.', fix: 'Equal values must not resolve each other.' },
      { mistake: 'Believing the nested loop makes it O(n²).', fix: 'Every index is popped at most once over the whole run.' },
    ],
  },
  visual: {
    fields: [listField('array', 'Array', { minLength: 1, maxLength: 10, min: 1, max: 99 })],
    defaults: { array: [4, 5, 2, 25, 7, 3, 8, 1] },
    presets: [
      { label: 'Mixed [4, 5, 2, 25, 7, 3, 8, 1]', input: { array: [4, 5, 2, 25, 7, 3, 8, 1] } },
      { label: 'Decreasing: everything waits', input: { array: [9, 7, 5, 3, 1] } },
      { label: 'Increasing: resolved immediately', input: { array: [1, 3, 5, 7, 9] } },
      { label: 'Equal values', input: { array: [5, 5, 5, 6] } },
    ],
    random: () => ({ array: randomInts(8, 1, 20) }),
    trace: ({ array }) => traceNextGreater(array),
    View: ArrayView,
    legend: [{ mark: 'key', label: 'Waiting on the stack' }, { mark: 'active', label: 'Current element' }, { mark: 'found', label: 'Answer found' }],
  },
  code: {
    pseudo: `stack ← empty; answer[i] ← −1 for all i                 //@init
for i ← 0 to n − 1 do
  while stack not empty and a[top] < a[i] do
    answer[pop()] ← a[i]                               //@resolve
  push i                                              //@push
return answer                                         //@done`,
    python: `def next_greater(a):
    answer, stack = [-1] * len(a), []                  #@init
    for i, x in enumerate(a):
        while stack and a[stack[-1]] < x:
            answer[stack.pop()] = x                    #@resolve
        stack.append(i)                                #@push
    return answer                                      #@done


print(next_greater([4, 5, 2, 25, 7, 3, 8, 1]))`,
    cpp: `#include <iostream>
#include <stack>
#include <vector>
using namespace std;

vector<int> nextGreater(const vector<int>& a) {
    vector<int> answer(a.size(), -1);
    stack<int> st;                                                     //@init
    for (int i = 0; i < (int)a.size(); i++) {
        while (!st.empty() && a[st.top()] < a[i]) { answer[st.top()] = a[i]; st.pop(); }   //@resolve
        st.push(i);                                                    //@push
    }
    return answer;                                                     //@done
}

int main() {
    for (int x : nextGreater({4, 5, 2, 25, 7, 3, 8, 1})) cout << x << " ";
    cout << endl;
}`,
    java: `import java.util.*;

public class NextGreater {
    static int[] nextGreater(int[] a) {
        int[] answer = new int[a.length];
        Arrays.fill(answer, -1);
        Deque<Integer> stack = new ArrayDeque<>();                           //@init
        for (int i = 0; i < a.length; i++) {
            while (!stack.isEmpty() && a[stack.peek()] < a[i]) answer[stack.pop()] = a[i];   //@resolve
            stack.push(i);                                                   //@push
        }
        return answer;                                                       //@done
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(nextGreater(new int[] {4, 5, 2, 25, 7, 3, 8, 1})));
    }
}`,
  },
  lineNotes: {
    init: 'Nobody has an answer yet; the stack is empty.',
    resolve: 'The current element is the first larger one to the right of the waiting top.',
    push: 'The current element now waits for its own next greater element.',
    done: 'Whatever still waits has no greater element to its right.',
  },
  predict: { misconceptions: ngeMisconceptions },
  practice: (rng) => [
    { id: 'nge-mcq-1', type: 'mcq', prompt: 'Next greater elements of [4, 5, 2, 25]?', options: ['[5, 25, 25, −1]', '[5, 25, 25, 25]', '[25, 25, 25, −1]', '[5, −1, 25, −1]'], answer: 0, explanation: '4 → 5, 5 → 25, 2 → 25, 25 → none.', hint: 'The FIRST larger element to the right.', check: () => traceNextGreater([4, 5, 2, 25]).at(-1).vars.result.join() === '5,25,25,-1' },
    { id: 'nge-mcq-2', type: 'mcq', prompt: 'Why is the monotonic-stack algorithm O(n) despite the nested while loop?', options: ['The while loop runs at most once', 'Each index is pushed once and popped at most once overall', 'The array is sorted first', 'It is O(n log n)'], answer: 1, explanation: 'Total pops ≤ total pushes = n.', hint: 'Count pushes and pops over the whole run.' },
    { id: 'nge-mcq-3', type: 'mcq', prompt: 'In which order are the values on the stack (bottom → top)?', options: ['Increasing', 'Decreasing (non-increasing)', 'Random', 'Sorted by index only'], answer: 1, explanation: 'A larger value would already have popped the smaller ones above it.', hint: 'What does a larger new element do?' },
    traceState({
      id: 'nge-trace-1', trace: (i) => traceNextGreater(i.array), input: { array: [13, 7, 6, 12, 10] }, rng,
      randomInput: (r) => ({ array: randomInts(6, 1, 20, r) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.result,
      prompt: (i) => `Type the next greater element of every position of ${list(i.array)} (−1 if none).`,
      explanation: (i) => `${list(traceNextGreater(i.array).at(-1).vars.result)}.`,
      hint: 'For each element, look right for the first strictly larger one.',
    }),
    predictNext({
      id: 'nge-next-1', trace: (i) => traceNextGreater(i.array), input: { array: [4, 5, 2, 25, 7, 3, 8, 1] }, rng,
      randomInput: (r) => ({ array: randomInts(8, 1, 20, r) }),
      inputLabel: (i) => `array ${list(i.array)}`,
      stateLabel: (cur) => `Stack (indices, bottom → top): ${list(cur.state.rows[1].values)}.`,
      pickIndex: after(['resolve', 'push']),
      misconceptions: ngeMisconceptions,
    }),
    { id: 'nge-err-1', type: 'find-error', prompt: 'This version returns the right values but cannot place them at the right positions. Which line is the problem?', code: `for x in a:
    while stack and stack[-1] < x:
        answer.append(x)
        stack.pop()
    stack.append(x)`, options: ['for x in a:', 'while stack and stack[-1] < x:', 'answer.append(x)  (and pushing values instead of indices)', 'stack.pop()'], answer: 2, explanation: 'Answers arrive out of order; push indices and write answer[stack.pop()] = x.', hint: 'Whose answer is x?' },
  ],
};

// ── Infix → postfix ─────────────────────────────────────────────────────────
/** Random well-formed infix expression over `atoms` and `ops` (at most ~13 characters). */
function randomExpr(r, atoms, ops, depth = 2) {
  if (depth === 0 || r() < 0.25) return atoms[randInt(r, 0, atoms.length - 1)];
  const e = `${randomExpr(r, atoms, ops, depth - 1)}${ops[randInt(r, 0, ops.length - 1)]}${randomExpr(r, atoms, ops, depth - 1)}`;
  return depth < 2 && r() < 0.4 ? `(${e})` : e;
}
function validInfix(e) {
  const s = e.replace(/\s+/g, '');
  if (!s) return 'Enter an expression, e.g. a+b*c.';
  if (!/^[A-Za-z0-9+\-*/^()]+$/.test(s)) return 'Use single letters or digits, + − * / ^ and parentheses.';
  let depth = 0; let expectOperand = true;
  for (const c of s) {
    if (c === '(') { if (!expectOperand) return 'An operator is missing before "(".'; depth++; } else if (c === ')') { if (expectOperand) return 'An operand is missing before ")".'; depth--; if (depth < 0) return 'Unbalanced parentheses.'; } else if (PREC[c]) { if (expectOperand) return `An operand is missing before "${c}".`; expectOperand = true; } else { if (!expectOperand) return 'Two operands in a row: use single-character operands separated by operators.'; expectOperand = false; }
  }
  if (depth) return 'Unbalanced parentheses.';
  if (expectOperand) return 'The expression ends with an operator.';
  return null;
}
function infixMisconceptions({ cur, next }) {
  if (next.line !== 'operator') return [];
  const { c, popped } = next.vars;
  const ops = cur.state.arrays[0].values;
  if (popped.length) return [`'${c}' : nothing on the stack binds tighter, push it.`];   // ignores precedence
  const top = ops.at(-1);
  if (top && top !== '(') return [`'${c}' : first pop '${top}' (higher or equal precedence, left-associative) to the output, then push '${c}'.`];   // pops lower precedence / right-assoc
  return [];
}

export const infixPostfix = {
  topicId: 'stack',
  subtopicId: 'infix-postfix-prefix',
  title: 'Infix to Postfix (Shunting-Yard) and Postfix Evaluation',
  summary: 'Convert a + b * c into a b c * + with an operator stack that respects precedence and parentheses, then evaluate postfix with a value stack.',
  content: {
    introduction: `We write **infix** expressions — operators between operands: 3 + 4 * 2. Computers find **postfix** (reverse Polish notation, operators after their operands: 3 4 2 * +) much easier: no parentheses and no precedence rules are needed to evaluate it. **Prefix** (Polish) notation puts the operator first: + 3 * 4 2.

**Shunting-yard** (Dijkstra) converts infix to postfix with one stack of operators:

- an **operand** goes straight to the output;
- **(** is pushed; **)** pops operators to the output until the matching (;
- an **operator** first pops every operator on the stack that binds **at least as tightly** (higher precedence, or equal precedence and left-associative), then is pushed. ^ is **right-associative**, so 2^3^2 = 2^(3^2);
- at the end, everything left on the stack is popped.

**Evaluating postfix** needs a second stack of values: a number is pushed; an operator pops **b then a** and pushes **a op b**.`,
    motivation: 'Every calculator, compiler and spreadsheet has to respect precedence and parentheses. Shunting-yard plus a value stack is the classic, compact way to do it — and a great example of two stacks cooperating.',
    realWorld: ['Calculators and spreadsheet formulas', 'Compilers and interpreters (expression parsing)', 'RPN calculators (HP) and the Forth language', 'Database query and filter languages', 'Stack-based virtual machines (Java bytecode, WebAssembly)'],
    concepts: ['Infix, postfix, prefix notation', 'Operator precedence', 'Left vs right associativity', 'Operator stack (shunting-yard)', 'Value stack (evaluation)', 'Order of operands: pop b, then a'],
    howItWorks: ['Scan the infix tokens left to right.', 'Operands → output; "(" → push; ")" → pop until "(".', 'Operator → pop while the top binds at least as tightly (respecting ^’s right associativity), then push.', 'At the end pop everything. To evaluate the postfix: push numbers; for an operator pop b, pop a, push a op b.'],
    complexity: {
      rows: [
        { label: 'Conversion', value: 'O(n)', note: 'Each token is pushed and popped at most once.' },
        { label: 'Evaluation', value: 'O(n)', note: 'One push or pop per token.' },
        { label: 'Space', value: 'O(n)', note: 'The stacks.' },
      ],
      properties: ['Linear time', 'Handles precedence and parentheses', 'Postfix needs no parentheses'],
    },
    advantages: ['Simple, linear and robust', 'Postfix is trivial to evaluate', 'Extends to functions and unary operators'],
    limitations: ['Unary minus needs extra handling', 'Error reporting for malformed input must be added', 'This lesson uses single-character operands'],
    mistakes: [
      { mistake: 'Popping b and a in the wrong order.', fix: 'For a − b the stack holds a below b: pop b first, then a, compute a − b.' },
      { mistake: 'Treating ^ as left-associative.', fix: '2^3^2 = 2^9 = 512, not 8^2 = 64: do not pop an equal-precedence ^.' },
      { mistake: 'Pushing an operator without popping higher-precedence ones first.', fix: 'a*b+c must become a b * c +, not a b c + *.' },
    ],
  },
  visual: {
    fields: [textField('expr', 'Infix expression', { maxLength: 20 }, 'Single letters or digits with + − * / ^ and ( )')],
    defaults: { expr: '3+4*2/(1-5)^2' },
    presets: [
      { label: '3+4*2/(1-5)^2 (evaluated)', input: { expr: '3+4*2/(1-5)^2' } },
      { label: 'a+b*c', input: { expr: 'a+b*c' } },
      { label: 'Parentheses: (a+b)*c', input: { expr: '(a+b)*c' } },
      { label: 'Right-associative: 2^3^2', input: { expr: '2^3^2' } },
      { label: 'Left-associative: 8-3-2', input: { expr: '8-3-2' } },
    ],
    random: () => ({ expr: ['a+b*c-d', '(a+b)*(c-d)', 'a*b+c*d', '1+2*3-4', '(1+2)*(3+4)', '2*3^2-5'][Math.floor(Math.random() * 6)] }),
    validate: ({ expr }) => validInfix(expr),
    trace: ({ expr }) => traceInfixToPostfix(expr),
    View: StringView,
    legend: [{ mark: 'active', label: 'Token being read' }],
  },
  code: {
    pseudo: `output ← []; ops ← empty stack                       //@init
for each token c do
  if c is an operand then output c                   //@operand
  else if c = "(" then push c                        //@open
  else if c = ")" then pop to output until "("       //@close
  else pop while top binds at least as tightly; push c   //@operator
pop everything left to the output                    //@flush
evaluate: number → push; op → b ← pop, a ← pop, push a op b   //@eval-push
                                                     //@eval-apply
                                                     //@done`,
    python: `PREC = {"+": 1, "-": 1, "*": 2, "/": 2, "^": 3}


def to_postfix(expr):
    out, ops = [], []                                  #@init
    for c in expr:
        if c.isalnum():
            out.append(c)                              #@operand
        elif c == "(":
            ops.append(c)                              #@open
        elif c == ")":
            while ops[-1] != "(":
                out.append(ops.pop())
            ops.pop()                                  #@close
        else:
            while ops and ops[-1] != "(" and (PREC[ops[-1]] > PREC[c] or (PREC[ops[-1]] == PREC[c] and c != "^")):
                out.append(ops.pop())
            ops.append(c)                              #@operator
    while ops:
        out.append(ops.pop())                          #@flush
    return "".join(out)


def evaluate(postfix):
    vals = []
    for c in postfix:
        if c.isdigit():
            vals.append(int(c))                        #@eval-push
        else:
            b, a = vals.pop(), vals.pop()
            vals.append({"+": a + b, "-": a - b, "*": a * b, "/": a / b, "^": a ** b}[c])   #@eval-apply
    return vals[0]                                     #@done


p = to_postfix("3+4*2/(1-5)^2")
print(p, evaluate(p))`,
    cpp: `#include <cmath>
#include <iostream>
#include <map>
#include <stack>
#include <string>
using namespace std;

map<char, int> PREC = {{'+', 1}, {'-', 1}, {'*', 2}, {'/', 2}, {'^', 3}};

string toPostfix(const string& expr) {
    string out; stack<char> ops;                                       //@init
    for (char c : expr) {
        if (isalnum(c)) out += c;                                      //@operand
        else if (c == '(') ops.push(c);                                //@open
        else if (c == ')') { while (ops.top() != '(') { out += ops.top(); ops.pop(); } ops.pop(); }   //@close
        else {
            while (!ops.empty() && ops.top() != '(' && (PREC[ops.top()] > PREC[c] || (PREC[ops.top()] == PREC[c] && c != '^'))) { out += ops.top(); ops.pop(); }
            ops.push(c);                                               //@operator
        }
    }
    while (!ops.empty()) { out += ops.top(); ops.pop(); }              //@flush
    return out;
}

double evaluate(const string& p) {
    stack<double> vals;
    for (char c : p) {
        if (isdigit(c)) { vals.push(c - '0'); continue; }              //@eval-push
        double b = vals.top(); vals.pop(); double a = vals.top(); vals.pop();
        vals.push(c == '+' ? a + b : c == '-' ? a - b : c == '*' ? a * b : c == '/' ? a / b : pow(a, b));   //@eval-apply
    }
    return vals.top();                                                 //@done
}

int main() {
    string p = toPostfix("3+4*2/(1-5)^2");
    cout << p << " " << evaluate(p) << endl;
}`,
    java: `import java.util.*;

public class ShuntingYard {
    static final Map<Character, Integer> PREC = Map.of('+', 1, '-', 1, '*', 2, '/', 2, '^', 3);

    static String toPostfix(String expr) {
        StringBuilder out = new StringBuilder(); Deque<Character> ops = new ArrayDeque<>();   //@init
        for (char c : expr.toCharArray()) {
            if (Character.isLetterOrDigit(c)) out.append(c);                   //@operand
            else if (c == '(') ops.push(c);                                    //@open
            else if (c == ')') { while (ops.peek() != '(') out.append(ops.pop()); ops.pop(); }   //@close
            else {
                while (!ops.isEmpty() && ops.peek() != '(' && (PREC.get(ops.peek()) > PREC.get(c) || (PREC.get(ops.peek()).equals(PREC.get(c)) && c != '^'))) out.append(ops.pop());
                ops.push(c);                                                   //@operator
            }
        }
        while (!ops.isEmpty()) out.append(ops.pop());                          //@flush
        return out.toString();
    }

    static double evaluate(String p) {
        Deque<Double> vals = new ArrayDeque<>();
        for (char c : p.toCharArray()) {
            if (Character.isDigit(c)) { vals.push((double) (c - '0')); continue; }   //@eval-push
            double b = vals.pop(), a = vals.pop();
            vals.push(c == '+' ? a + b : c == '-' ? a - b : c == '*' ? a * b : c == '/' ? a / b : Math.pow(a, b));   //@eval-apply
        }
        return vals.pop();                                                     //@done
    }

    public static void main(String[] args) {
        String p = toPostfix("3+4*2/(1-5)^2");
        System.out.println(p + " " + evaluate(p));
    }
}`,
  },
  lineNotes: {
    init: 'Empty output and an empty operator stack.',
    operand: 'Operands keep their order in postfix.',
    open: 'A parenthesis protects the operators below it.',
    close: 'Everything since the matching "(" is complete: output it.',
    operator: 'Operators that bind at least as tightly must be applied first, so they leave the stack before this one is pushed.',
    flush: 'Whatever is still waiting is applied last.',
    'eval-push': 'Numbers wait on the value stack.',
    'eval-apply': 'An operator takes the two most recent values (b on top, a below) and replaces them with a op b.',
    done: 'One value is left: the result.',
  },
  predict: { misconceptions: infixMisconceptions },
  practice: (rng) => [
    { id: 'ifx-mcq-1', type: 'mcq', prompt: 'What is a+b*c in postfix?', options: ['ab+c*', 'abc*+', 'abc+*', '+a*bc'], answer: 1, explanation: '* binds tighter, so b*c is computed first: a b c * +. (+a*bc is prefix.)', hint: 'Which operator is applied first?', check: () => traceInfixToPostfix('a+b*c').at(-1).vars.postfix === 'abc*+' },
    { id: 'ifx-mcq-2', type: 'mcq', prompt: 'What is 2^3^2?', options: ['64', '512', '36', '12'], answer: 1, explanation: '^ is right-associative: 2^(3^2) = 2^9 = 512.', hint: 'Which ^ is applied first?', check: () => traceInfixToPostfix('2^3^2').at(-1).vars.value === 512 },
    { id: 'ifx-mcq-3', type: 'mcq', prompt: 'Evaluating the postfix 8 3 −, which value is popped first?', options: ['8', '3', '−', 'Both at once'], answer: 1, explanation: '3 is on top: pop b = 3, then a = 8, compute 8 − 3 = 5.', hint: 'The most recently pushed value is on top.' },
    traceState({
      id: 'ifx-trace-1', trace: (i) => traceInfixToPostfix(i.expr), input: { expr: '(1+2)*(3+4)' }, rng,
      randomInput: (r) => ({ expr: randomExpr(r, '123456789', '+-*') }),
      pick: (s) => s.at(-1), select: (s) => [Math.round(s.vars.value)],
      prompt: (i) => `Evaluate ${i.expr} (convert to postfix or use the usual rules). Type the result.`,
      explanation: (i) => { const v = traceInfixToPostfix(i.expr).at(-1).vars; return `Postfix ${v.postfix.split('').join(' ')} evaluates to ${v.value}.`; },
      hint: 'Precedence: ^ before * and /, before + and −; ^ is right-associative.',
    }),
    predictNext({
      id: 'ifx-next-1', trace: (i) => traceInfixToPostfix(i.expr), input: { expr: 'a+b*c-d' }, rng,
      randomInput: (r) => ({ expr: randomExpr(r, 'abcde', '+-*/^') }),
      inputLabel: (i) => `infix ${i.expr}`,
      stateLabel: (cur) => `Operator stack: [${cur.state.arrays[0].values.join(' ')}], output: ${cur.state.arrays[1].values.join(' ') || '(empty)'}.`,
      pickIndex: after(['operator']),
      misconceptions: infixMisconceptions,
    }),
    { id: 'ifx-err-1', type: 'find-error', prompt: 'This postfix evaluator computes 8 3 − as −5. Which line is wrong?', code: `for c in postfix:
    if c.isdigit():
        vals.append(int(c))
    else:
        a, b = vals.pop(), vals.pop()
        vals.append(a - b if c == "-" else a + b)`, options: ['if c.isdigit():', 'vals.append(int(c))', 'a, b = vals.pop(), vals.pop()', 'vals.append(a - b if c == "-" else a + b)'], answer: 2, explanation: 'The first pop is the RIGHT operand: b, a = vals.pop(), vals.pop().', hint: 'Which operand is on top?' },
  ],
};

// ── Deque: sliding-window maximum ───────────────────────────────────────────
function dequeMisconceptions({ next, input }) {
  if (next.line !== 'record') return [];
  const a = input.array;
  const dq = next.state.rows[0].values;
  const window = `[${next.vars.i - input.k + 1}..${next.vars.i}]`;
  const out = [];
  const back = dq.at(-1);
  if (a[back] !== next.vars.max) out.push(`Window ${window}: the maximum is at the front, a[${back}] = ${a[back]}.`);   // reads the back
  const newest = next.vars.i;
  if (a[newest] !== next.vars.max && newest !== back) out.push(`Window ${window}: the maximum is at the front, a[${newest}] = ${a[newest]}.`);   // takes the newest element
  return out;
}

export const dequeLesson = {
  topicId: 'queue',
  subtopicId: 'deque',
  title: 'Deque: Sliding-Window Maximum',
  summary: 'A double-ended queue adds and removes at both ends in O(1); kept in decreasing order, it gives the maximum of every window in O(n) total.',
  content: {
    introduction: `A **deque** (double-ended queue, "deck") supports **push and pop at both ends** in O(1): pushFront, pushBack, popFront, popBack. It generalises both the stack (one end) and the queue (in at the back, out at the front). Python’s collections.deque, C++ std::deque and Java’s ArrayDeque implement it, usually as a circular buffer.

A classic use is the **sliding-window maximum**: report the maximum of every window of k consecutive elements. Recomputing each window costs O(n · k). With a deque of **indices whose values decrease from front to back**:

- before adding index i, **pop from the back** every index whose value is ≤ a[i] — they can never be a maximum again while i is in the window;
- push i at the back;
- **pop from the front** the index that has slid out of the window;
- the **front** now holds the window’s maximum.

Every index enters and leaves the deque at most once: **O(n)** overall.`,
    motivation: 'Moving maxima and minima appear in monitoring dashboards, signal processing, trading ("highest price in the last k minutes") and many DP optimisations. The monotonic deque is the standard O(n) tool — and a great showcase for needing both ends of a queue.',
    realWorld: ['Highest price or temperature in the last k readings', 'Rate limiting and monitoring windows', 'Work-stealing schedulers (deques of tasks)', 'Undo history with a size limit', 'Palindrome checks and browser history'],
    concepts: ['Deque operations at both ends', 'Circular-buffer implementation', 'Monotonic deque', 'Storing indices to know when they expire', 'Amortised O(n)', 'Window [i − k + 1 … i]'],
    howItWorks: ['For each i: pop back while a[back] ≤ a[i].', 'Push i at the back.', 'If the front index ≤ i − k, pop it from the front.', 'Once i ≥ k − 1, record a[front] as the window maximum.'],
    complexity: {
      rows: [
        { label: 'Deque operation', value: 'O(1)', note: 'At either end.' },
        { label: 'Sliding-window maximum', value: 'O(n)', note: 'Each index pushed and popped at most once.' },
        { label: 'Naive', value: 'O(n · k)', note: 'Max of every window from scratch.' },
        { label: 'Space', value: 'O(k)', note: 'The deque never holds more than one window.' },
      ],
      properties: ['Monotonic (decreasing) values', 'Indices, so expired ones can be detected'],
    },
    advantages: ['O(1) at both ends', 'O(n) moving maximum/minimum', 'Replaces a heap with simpler, faster code for windows'],
    limitations: ['Only windows that slide forward', 'For arbitrary range maxima use a sparse table or segment tree'],
    mistakes: [
      { mistake: 'Storing values instead of indices.', fix: 'You need the index to know when an element leaves the window.' },
      { mistake: 'Reading the maximum from the back.', fix: 'The deque decreases from front to back: the front is the maximum.' },
      { mistake: 'Using a plain list and pop(0) in Python.', fix: 'list.pop(0) is O(n); use collections.deque.popleft().' },
    ],
  },
  visual: {
    fields: [listField('array', 'Array', { minLength: 1, maxLength: 10, min: -9, max: 99 }), intField('k', 'Window size k', { min: 1, max: 10 })],
    defaults: { array: [1, 3, -1, -3, 5, 3, 6, 7], k: 3 },
    presets: [
      { label: 'Classic [1, 3, −1, −3, 5, 3, 6, 7], k = 3', input: { array: [1, 3, -1, -3, 5, 3, 6, 7], k: 3 } },
      { label: 'Decreasing: the front keeps expiring', input: { array: [9, 8, 7, 6, 5, 4], k: 2 } },
      { label: 'Increasing: every new element clears the deque', input: { array: [1, 2, 3, 4, 5, 6], k: 3 } },
      { label: 'k = 1: every element is its own maximum', input: { array: [4, 2, 12, 3], k: 1 } },
    ],
    random: () => ({ array: randomInts(8, 0, 20), k: 3 }),
    validate: ({ array, k }) => (k > array.length ? `k must be at most ${array.length}.` : null),
    trace: ({ array, k }) => traceSlidingMax(array, k),
    View: ArrayView,
    legend: [{ mark: 'key', label: 'In the deque' }, { mark: 'active', label: 'Current element' }, { mark: 'eliminated', label: 'Removed' }, { mark: 'found', label: 'Window maximum' }],
  },
  code: {
    pseudo: `dq ← empty deque of indices                           //@init
for i ← 0 to n − 1 do
  while dq not empty and a[back] ≤ a[i] do popBack   //@pop-back
  pushBack(i)                                         //@push-back
  if front ≤ i − k then popFront                      //@pop-front
  if i ≥ k − 1 then record a[front]                   //@record
return the recorded maxima                            //@done`,
    python: `from collections import deque


def window_max(a, k):
    dq, out = deque(), []                              #@init
    for i, x in enumerate(a):
        while dq and a[dq[-1]] <= x:
            dq.pop()                                   #@pop-back
        dq.append(i)                                   #@push-back
        if dq[0] <= i - k:
            dq.popleft()                               #@pop-front
        if i >= k - 1:
            out.append(a[dq[0]])                       #@record
    return out                                         #@done


print(window_max([1, 3, -1, -3, 5, 3, 6, 7], 3))`,
    cpp: `#include <deque>
#include <iostream>
#include <vector>
using namespace std;

vector<int> windowMax(const vector<int>& a, int k) {
    deque<int> dq; vector<int> out;                                    //@init
    for (int i = 0; i < (int)a.size(); i++) {
        while (!dq.empty() && a[dq.back()] <= a[i]) dq.pop_back();     //@pop-back
        dq.push_back(i);                                               //@push-back
        if (dq.front() <= i - k) dq.pop_front();                       //@pop-front
        if (i >= k - 1) out.push_back(a[dq.front()]);                  //@record
    }
    return out;                                                        //@done
}

int main() {
    for (int x : windowMax({1, 3, -1, -3, 5, 3, 6, 7}, 3)) cout << x << " ";
    cout << endl;
}`,
    java: `import java.util.*;

public class WindowMax {
    static List<Integer> windowMax(int[] a, int k) {
        Deque<Integer> dq = new ArrayDeque<>(); List<Integer> out = new ArrayList<>();   //@init
        for (int i = 0; i < a.length; i++) {
            while (!dq.isEmpty() && a[dq.peekLast()] <= a[i]) dq.pollLast();   //@pop-back
            dq.offerLast(i);                                                 //@push-back
            if (dq.peekFirst() <= i - k) dq.pollFirst();                     //@pop-front
            if (i >= k - 1) out.add(a[dq.peekFirst()]);                      //@record
        }
        return out;                                                          //@done
    }

    public static void main(String[] args) {
        System.out.println(windowMax(new int[] {1, 3, -1, -3, 5, 3, 6, 7}, 3));
    }
}`,
  },
  lineNotes: {
    init: 'The deque will hold candidate indices, best first.',
    'pop-back': 'A newer, larger (or equal) element makes this one useless.',
    'push-back': 'The new element is a candidate for future windows.',
    'pop-front': 'The front candidate has slid out of the window.',
    record: 'The front is the largest value in the current window.',
    done: 'Each index entered and left the deque at most once.',
  },
  predict: { misconceptions: dequeMisconceptions },
  practice: (rng) => [
    { id: 'dq-mcq-1', type: 'mcq', prompt: 'Which operations does a deque support in O(1)?', options: ['Only push and pop at the back', 'Push and pop at both ends', 'Random access and insertion in the middle', 'Only removal at the front'], answer: 1, explanation: 'Double-ended: front and back.', hint: 'Double-ended queue.' },
    { id: 'dq-mcq-2', type: 'mcq', prompt: 'Window maxima of [1, 3, −1, −3, 5, 3, 6, 7] with k = 3?', options: ['[3, 3, 5, 5, 6, 7]', '[3, 3, −1, 5, 6, 7]', '[1, 3, 5, 5, 6, 7]', '[3, 5, 5, 6, 7, 7]'], answer: 0, explanation: 'Windows: [1,3,−1]→3, [3,−1,−3]→3, [−1,−3,5]→5, [−3,5,3]→5, [5,3,6]→6, [3,6,7]→7.', hint: 'Run the classic preset.', check: () => traceSlidingMax([1, 3, -1, -3, 5, 3, 6, 7], 3).at(-1).vars.maxima.join() === '3,3,5,5,6,7' },
    { id: 'dq-mcq-3', type: 'mcq', prompt: 'Why can an index be removed from the BACK when a larger element arrives?', options: ['To save memory only', 'Because it is older and smaller: while the new element is in the window, the old one can never be the maximum', 'Because the back is always outside the window', 'It cannot'], answer: 1, explanation: 'The new element stays in the window at least as long and is at least as large.', hint: 'Compare their lifetimes and values.' },
    traceState({
      id: 'dq-trace-1', trace: (i) => traceSlidingMax(i.array, i.k), input: { array: [4, 2, 12, 11, -5, 7, 3], k: 2 }, rng,
      randomInput: (r) => ({ array: randomInts(7, 0, 20, r), k: randInt(r, 2, 4) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.maxima,
      prompt: (i) => `Type the maximum of every window of ${i.k} consecutive elements of ${list(i.array)}.`,
      explanation: (i) => `${list(traceSlidingMax(i.array, i.k).at(-1).vars.maxima)}.`,
      hint: 'Slide the window one step at a time.',
    }),
    predictNext({
      id: 'dq-next-1', trace: (i) => traceSlidingMax(i.array, i.k), input: { array: [1, 3, -1, -3, 5, 3, 6, 7], k: 3 }, rng,
      randomInput: (r) => ({ array: randomInts(8, 0, 20, r), k: 3 }),
      inputLabel: (i) => `array ${list(i.array)}, window ${i.k}`,
      stateLabel: (cur) => `Deque (front → back): ${list(cur.state.rows[0].values)}.`,
      pickIndex: after(['record']),
      misconceptions: dequeMisconceptions,
    }),
    { id: 'dq-err-1', type: 'find-error', prompt: 'This sliding-window maximum is correct but O(n · k) in Python. Which line is the problem?', code: `dq = []
for i, x in enumerate(a):
    while dq and a[dq[-1]] <= x:
        dq.pop()
    dq.append(i)
    if dq[0] <= i - k:
        dq.pop(0)`, options: ['dq = []  (a list; dq.pop(0) shifts every element)', 'while dq and a[dq[-1]] <= x:', 'dq.append(i)', 'if dq[0] <= i - k:'], answer: 0, explanation: 'list.pop(0) is O(n). Use collections.deque and popleft().', hint: 'Which list operation is not O(1)?' },
  ],
};

export default [circularList, monotonicStack, infixPostfix, dequeLesson];
