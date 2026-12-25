import { traceBalanced, traceStackOps } from '../algorithms/stackQueue';
import { BracketView, StackView } from '../engine/views/StructureViews';
import { intField, opsField, textField } from '../engine/fields';
import { pickOne, predictNext, randInt, shuffled, traceState } from '../practice/generators';

// ── Practice helpers (Stage 1 audit ED-01 / ED-02) ──────────────────────────
const opsLabel = (ops) => ops.map((o) => (o.arg === undefined ? o.op : `${o.op} ${o.arg}`)).join(', ');
/** Random operations with distinct values, starting with a push. */
function randomStackOps(rng, count) {
  const values = shuffled(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  return Array.from({ length: count }, (_, k) => { const x = rng(); return k === 0 || x < 0.6 ? { op: 'push', arg: values.pop() } : { op: x < 0.9 ? 'pop' : 'peek' }; });
}
/** Steps right before the check of the next operation: "what does the next operation do?" */
const beforeCheck = (lines) => (steps, rng) => {
  const idx = steps.map((s, k) => (k > 0 && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0);
  return idx.length ? pickOne(rng, idx) : -1;
};
function stackMisconceptions({ next }) {
  if (next.line !== 'overflow-check' && next.line !== 'underflow-check') return []; // only about the next operation's check
  const { items, capacity } = next.state;
  const size = items.length;
  const op = next.vars.op;
  if (op.startsWith('push')) {
    const v = op.split(' ')[1];
    return [
      size === capacity ? `${op}: size ${size} < capacity ${capacity}, so there is room.` : `${op}: the stack is full (size ${capacity} = capacity) → STACK OVERFLOW. The push is rejected.`,
      `Place ${v} on top. top = ${size}. Push is O(1): only the top changes.`, // skips the capacity check
      `${op}: size ${size + 1} < capacity ${capacity + 1}, so there is room.`,
    ];
  }
  return [
    size ? `${op}: the stack is empty → STACK UNDERFLOW. There is nothing to ${op === 'pop' ? 'remove' : 'read'}.` : `${op}: the stack is not empty (size 1).`,
    size ? `Remove and return the top element ${items[0]}. Last In, First Out. top = ${size - 2}.` : null, // takes the bottom (FIFO thinking)
    size > 1 ? `${op}: the stack is not empty (size ${size - 1}).` : null,
    size ? `Peek returns the top element ${items[0]} without removing it.` : null,
  ];
}

const BRACKETS = ['()', '[]', '{}'];
function randomBrackets(rng) {
  const n = randInt(rng, 4, 6);
  let s = '';
  const open = [];
  for (let k = 0; k < n; k++) {
    if (open.length && (rng() < 0.5 || n - k <= open.length)) {
      const want = open.pop();
      s += rng() < 0.8 ? want : pickOne(rng, BRACKETS.map((b) => b[1]).filter((c) => c !== want));
    } else {
      const b = pickOne(rng, BRACKETS);
      open.push(b[1]);
      s += b[0];
    }
  }
  return s;
}
const PAIR = { ')': '(', ']': '[', '}': '{' };
function bracketMisconceptions({ next }) {
  const { ch, stack } = next.vars; // stack before this closer is handled
  const top = stack.at(-1);
  const bottom = stack[0];
  const out = [];
  if (top === PAIR[ch]) out.push(`'${ch}' needs '${PAIR[ch]}' on top, but the top is '${top}' → NOT balanced.`);
  else if (top) out.push(`'${ch}' — the top of the stack is '${top}', which matches.`);
  else out.push(`'${ch}' — the top of the stack is '${PAIR[ch]}', which matches.`);
  if (bottom && bottom !== top) out.push(bottom === PAIR[ch] ? `'${ch}' — the top of the stack is '${bottom}', which matches.` : `'${ch}' needs '${PAIR[ch]}' on top, but the top is '${bottom}' → NOT balanced.`); // looks at the bottom
  if (top) out.push(`Pop '${top}': the pair at positions ${next.vars.i - 1} and ${next.vars.i} is matched.`); // skips the check
  return out;
}

const STACK_OPS = { push: 1, pop: 0, peek: 0 };

export const stackImplementation = {
  topicId: 'stack',
  subtopicId: 'implementation',
  title: 'Stack Implementation',
  summary: 'A Last-In-First-Out collection: push and pop happen only at the top.',
  content: {
    introduction: `A **stack** is a collection where elements are added and removed at the same end, the **top**. The last element pushed is the first one popped: **LIFO** (Last In, First Out).

Core operations, all **O(1)**:
- **push(x)** — put x on top;
- **pop()** — remove and return the top element;
- **peek()** — return the top element without removing it.

This lesson uses an **array with a fixed capacity**, so you can also see **overflow** (push onto a full stack) and **underflow** (pop from an empty one).`,
    motivation: 'Stacks model anything that must be undone in reverse order. The CPU call stack is one, so understanding stacks explains recursion, stack overflows and how expressions are evaluated.',
    realWorld: ['Function call stack (local variables, return addresses)', 'Undo/redo in editors', 'Browser back button', 'Expression evaluation and compilers (parsing)', 'Depth-first search'],
    concepts: ['LIFO order', 'top index (−1 means empty)', 'Overflow and underflow', 'Array-based vs linked-list-based implementation', 'Amortised O(1) push for dynamic arrays'],
    howItWorks: ['Keep an array and an index top (initially −1).', 'push(x): if top = capacity − 1 report overflow; otherwise top ← top + 1 and store x at a[top].', 'pop(): if top = −1 report underflow; otherwise return a[top] and decrease top.', 'peek(): return a[top] if the stack is not empty.'],
    complexity: {
      rows: [
        { label: 'push', value: 'O(1)', note: 'Write at the top index.' },
        { label: 'pop', value: 'O(1)', note: 'Read the top and move the index.' },
        { label: 'peek', value: 'O(1)', note: 'Read only.' },
        { label: 'Space', value: 'O(n)', note: 'One slot per element (capacity for a fixed array).' },
      ],
      properties: ['LIFO', 'Access only at one end'],
    },
    advantages: ['All operations O(1)', 'Very simple and cache friendly when array-based', 'Natural fit for nested and recursive structures'],
    limitations: ['No access to elements below the top without popping', 'Fixed-capacity arrays can overflow; dynamic arrays occasionally pay O(n) to grow', 'Searching is O(n)'],
    mistakes: [
      { mistake: 'Popping without checking for an empty stack.', fix: 'Always check isEmpty first (or handle the exception) — underflow is a common bug.' },
      { mistake: 'Thinking peek removes the element.', fix: 'peek only reads the top; the stack is unchanged.' },
      { mistake: 'Using the bottom of the array as the top.', fix: 'Pushing at index 0 means shifting everything — O(n). Use the end of the array as the top.' },
    ],
  },
  visual: {
    fields: [
      intField('capacity', 'Capacity', { min: 1, max: 8 }),
      opsField('ops', 'Operations', STACK_OPS, { maxOps: 12 }),
    ],
    defaults: { capacity: 4, ops: [{ op: 'push', arg: 10 }, { op: 'push', arg: 20 }, { op: 'push', arg: 30 }, { op: 'peek' }, { op: 'pop' }, { op: 'push', arg: 40 }, { op: 'pop' }, { op: 'pop' }] },
    presets: [
      { label: 'Basic push / pop', input: { capacity: 4, ops: [{ op: 'push', arg: 10 }, { op: 'push', arg: 20 }, { op: 'push', arg: 30 }, { op: 'peek' }, { op: 'pop' }, { op: 'push', arg: 40 }, { op: 'pop' }, { op: 'pop' }] } },
      { label: 'Overflow', input: { capacity: 2, ops: [{ op: 'push', arg: 1 }, { op: 'push', arg: 2 }, { op: 'push', arg: 3 }] } },
      { label: 'Underflow', input: { capacity: 3, ops: [{ op: 'push', arg: 5 }, { op: 'pop' }, { op: 'pop' }] } },
      { label: 'Reversing 1 2 3', input: { capacity: 3, ops: [{ op: 'push', arg: 1 }, { op: 'push', arg: 2 }, { op: 'push', arg: 3 }, { op: 'pop' }, { op: 'pop' }, { op: 'pop' }] } },
    ],
    trace: ({ capacity, ops }) => traceStackOps(ops, capacity),
    View: StackView,
    legend: [{ mark: 'found', label: 'Just pushed' }, { mark: 'compare', label: 'Top being checked' }, { mark: 'active', label: 'Peeked' }, { mark: 'error', label: 'Overflow' }],
  },
  code: {
    pseudo: `structure Stack(capacity)
  items ← empty array; top ← −1

procedure push(x)
  if top = capacity − 1 then error "overflow"     //@overflow-check
  top ← top + 1; items[top] ← x                   //@push

function pop()
  if top = −1 then error "underflow"              //@underflow-check
  x ← items[top]; top ← top − 1; return x         //@pop

function peek()
  if top = −1 then error "empty"                  //@underflow-check
  return items[top]                               //@peek`,
    python: `class Stack:
    def __init__(self, capacity):
        self.items = []
        self.capacity = capacity

    def push(self, x):
        if len(self.items) == self.capacity:      #@overflow-check
            raise OverflowError("stack overflow")
        self.items.append(x)                      #@push

    def pop(self):
        if not self.items:                        #@underflow-check
            raise IndexError("stack underflow")
        return self.items.pop()                   #@pop

    def peek(self):
        if not self.items:                        #@underflow-check
            raise IndexError("stack is empty")
        return self.items[-1]                     #@peek


s = Stack(4)
s.push(10); s.push(20); s.push(30)
print(s.peek(), s.pop(), s.pop())`,
    cpp: `#include <iostream>
#include <stdexcept>
#include <vector>
using namespace std;

class Stack {
    vector<int> items;
    size_t capacity;
public:
    explicit Stack(size_t cap) : capacity(cap) {}
    void push(int x) {
        if (items.size() == capacity)             //@overflow-check
            throw overflow_error("stack overflow");
        items.push_back(x);                       //@push
    }
    int pop() {
        if (items.empty())                        //@underflow-check
            throw underflow_error("stack underflow");
        int x = items.back(); items.pop_back();   //@pop
        return x;
    }
    int peek() const {
        if (items.empty())                        //@underflow-check
            throw underflow_error("stack is empty");
        return items.back();                      //@peek
    }
};

int main() {
    Stack s(4);
    s.push(10); s.push(20); s.push(30);
    cout << s.peek() << " ";
    cout << s.pop() << " ";
    cout << s.pop() << endl;
}`,
    java: `public class ArrayStack {
    private final int[] items;
    private int top = -1;

    ArrayStack(int capacity) { items = new int[capacity]; }

    void push(int x) {
        if (top == items.length - 1)                     //@overflow-check
            throw new IllegalStateException("stack overflow");
        items[++top] = x;                                //@push
    }

    int pop() {
        if (top == -1)                                   //@underflow-check
            throw new IllegalStateException("stack underflow");
        return items[top--];                             //@pop
    }

    int peek() {
        if (top == -1)                                   //@underflow-check
            throw new IllegalStateException("stack is empty");
        return items[top];                               //@peek
    }

    public static void main(String[] args) {
        ArrayStack s = new ArrayStack(4);
        s.push(10); s.push(20); s.push(30);
        System.out.println(s.peek() + " " + s.pop() + " " + s.pop());
    }
}`,
  },
  lineNotes: {
    'overflow-check': 'Before pushing, make sure there is a free slot; otherwise this is a stack overflow.',
    push: 'Place the new element on top. Only the top changes, so this is O(1).',
    'underflow-check': 'Before reading or removing, make sure the stack is not empty; otherwise this is a stack underflow.',
    pop: 'Return the top element and shrink the stack by one.',
    peek: 'Read the top element without changing the stack.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: stackMisconceptions },
  practice: (rng) => [
    { id: 'stk-mcq-1', type: 'mcq', prompt: 'After push 1, push 2, pop, push 3, push 4, pop — what is on top?', options: ['1', '2', '3', '4'], answer: 2, explanation: 'Stack: [1] → [1,2] → [1] → [1,3] → [1,3,4] → [1,3]. Top = 3.', hint: 'Write the stack after every operation.', check: () => traceStackOps([{ op: 'push', arg: 1 }, { op: 'push', arg: 2 }, { op: 'pop' }, { op: 'push', arg: 3 }, { op: 'push', arg: 4 }, { op: 'pop' }], 5).at(-1).state.items.at(-1) === 3 },
    { id: 'stk-mcq-2', type: 'mcq', prompt: 'Which of these is NOT a typical use of a stack?', options: ['Undo history', 'Function calls', 'Printer job queue served in arrival order', 'Checking balanced brackets'], answer: 2, explanation: 'Serving jobs in arrival order is FIFO — that is a queue.', hint: 'Which one is "first come, first served"?' },
    { id: 'stk-mcq-3', type: 'mcq', prompt: 'In an array-based stack with top = −1 when empty, what is the condition for "full"?', options: ['top = 0', 'top = capacity', 'top = capacity − 1', 'top = −1'], answer: 2, explanation: 'Indices run 0 … capacity − 1, so the stack is full when top reaches the last index.', hint: 'What is the last valid index?' , check: () => traceStackOps([1, 2, 3, 4].map((v) => ({ op: 'push', arg: v })), 3).find((s) => s.message.includes('OVERFLOW')).vars.top === 3 - 1 },
    traceState({
      id: 'stk-trace-1', trace: (i) => traceStackOps(i.ops, 8), input: { ops: [{ op: 'push', arg: 5 }, { op: 'push', arg: 8 }, { op: 'push', arg: 2 }, { op: 'pop' }, { op: 'pop' }, { op: 'pop' }] }, rng,
      randomInput: (r) => { const vals = shuffled(r, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, randInt(r, 3, 4)); const ops = vals.map((v) => ({ op: 'push', arg: v })); ops.splice(randInt(r, 2, vals.length - 1), 0, { op: 'pop' }); return { ops: [...ops, { op: 'pop' }, { op: 'pop' }] }; },
      pick: (s) => s.at(-1), select: (s) => s.state.output,
      prompt: (i) => `Apply: ${opsLabel(i.ops)}. Type the popped values in order.`,
      explanation: (i) => `LIFO: every pop takes the most recently pushed value that is still there — ${traceStackOps(i.ops, 8).at(-1).state.output.join(', ')}.`,
      hint: 'Last in, first out: write the stack down after every operation.',
    }),
    predictNext({
      id: 'stk-next-1', trace: (i) => traceStackOps(i.ops, i.capacity), input: { capacity: 2, ops: [{ op: 'push', arg: 7 }, { op: 'push', arg: 9 }, { op: 'push', arg: 4 }] }, rng,
      randomInput: (r) => ({ capacity: randInt(r, 2, 3), ops: randomStackOps(r, 6) }),
      inputLabel: (i) => `capacity ${i.capacity}; ${opsLabel(i.ops)}`,
      stateLabel: (cur) => `Stack (bottom → top) after this step: [${cur.state.items.join(', ')}].`,
      pickIndex: beforeCheck(['overflow-check', 'underflow-check']),
      misconceptions: stackMisconceptions,
    }),
    { id: 'stk-err-1', type: 'find-error', prompt: 'This pop crashes with an IndexError on an empty stack instead of reporting underflow. Which line is missing a check?', code: `class Stack:
    def __init__(self):
        self.items = []
    def push(self, x):
        self.items.append(x)
    def pop(self):
        return self.items.pop()`, options: ['self.items = []', 'self.items.append(x)', 'def pop(self):', 'return self.items.pop() — no empty check before it'], answer: 3, explanation: 'pop must check `if not self.items` first and report underflow in a controlled way.', hint: 'What happens when items is empty?' },
  ],
};

export const balancedParentheses = {
  topicId: 'stack',
  subtopicId: 'balanced-parentheses',
  title: 'Balanced Parentheses',
  summary: 'Use a stack to check that every bracket is closed in the right order.',
  content: {
    introduction: `A string of brackets is **balanced** if every opening bracket \`( [ {\` has a matching closing bracket of the same type, and pairs are properly **nested** — \`([])\` is balanced, \`([)]\` is not.

A stack solves this naturally: push every opening bracket; when a closing bracket arrives, the **most recent unmatched opener** must be its partner — and that is exactly the stack top.`,
    motivation: 'Bracket matching is what compilers, code editors and JSON/XML parsers do constantly. It is also the clearest example of why LIFO order matters: the last bracket opened must be the first one closed.',
    realWorld: ['Compilers and interpreters checking syntax', 'Code editors highlighting matching brackets', 'Validating JSON, XML and HTML nesting', 'Evaluating arithmetic expressions'],
    concepts: ['Nesting = LIFO', 'Push on open, pop-and-compare on close', 'Three failure cases: wrong type, nothing to close, leftovers at the end', 'Ignoring non-bracket characters'],
    howItWorks: ['Create an empty stack.', 'For each character: if it is an opening bracket, push it.', 'If it is a closing bracket: if the stack is empty or the top is not the matching opener → not balanced; otherwise pop.', 'Ignore any other character.', 'At the end the string is balanced only if the stack is empty.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n)', note: 'Each character is processed once; each push/pop is O(1).' },
        { label: 'Best case', value: 'O(1)', note: 'The first character is an unmatched closer.' },
        { label: 'Worst case space', value: 'O(n)', note: 'All characters are openers, e.g. "(((((".' },
        { label: 'Extra space (typical)', value: 'O(depth)', note: 'Stack size = maximum nesting depth.' },
      ],
      properties: ['Single pass', 'Stack-based'],
    },
    advantages: ['Linear time, single pass', 'Handles several bracket types and arbitrary nesting', 'Easy to extend to report the position of the first error'],
    limitations: ['A simple counter is not enough when there are several bracket types', 'Does not handle brackets inside string literals unless you add rules for them'],
    mistakes: [
      { mistake: 'Using one counter: +1 for any opener, −1 for any closer.', fix: 'A counter accepts "([)]". You need a stack to know WHICH opener is pending.' },
      { mistake: 'Forgetting the final check that the stack is empty.', fix: '"((" has no mismatch during the scan but is still unbalanced.' },
      { mistake: 'Calling pop/top on an empty stack when a closer arrives.', fix: 'Check for empty first — ")(" must be rejected, not crash.' },
    ],
  },
  visual: {
    fields: [textField('text', 'Expression', { maxLength: 24, minLength: 0, allowed: /^[()[\]{}a-zA-Z0-9+\-*/ ]*$/, allowedLabel: 'brackets ()[]{}, letters, digits, spaces and + − * /' })],
    defaults: { text: '{[()()]}' },
    presets: [
      { label: 'Balanced: {[()()]}', input: { text: '{[()()]}' } },
      { label: 'Wrong nesting: ([)]', input: { text: '([)]' } },
      { label: 'Unclosed: ((a+b)', input: { text: '((a+b)' } },
      { label: 'Extra closer: (a+b))', input: { text: '(a+b))' } },
      { label: 'Expression: 2*(x+[y-1])', input: { text: '2*(x+[y-1])' } },
    ],
    trace: ({ text }) => traceBalanced(text),
    View: BracketView,
    legend: [{ mark: 'current', label: 'Current / matching pair' }, { mark: 'compare', label: 'Pushed, waiting' }, { mark: 'sorted', label: 'Matched' }, { mark: 'error', label: 'Mismatch' }],
  },
  code: {
    pseudo: `function isBalanced(s)
  stack ← empty
  for each ch in s do (skip anything that is not a bracket)   //@scan
    if ch is ( or [ or { then push ch                      //@open
    else if ch is ) or ] or } then
      if stack is empty or top ≠ partner(ch) then return false   //@mismatch
      pop                                                  //@match
  return stack is empty                                    //@final`,
    python: `def is_balanced(s):
    pairs = {')': '(', ']': '[', '}': '{'}
    stack = []
    for ch in s:                                       #@scan
        if ch in '([{':
            stack.append(ch)                           #@open
        elif ch in pairs:
            if not stack or stack[-1] != pairs[ch]:    #@mismatch
                return False
            stack.pop()                                #@match
    return not stack                                   #@final


print(is_balanced("{[()()]}"), is_balanced("([)]"))`,
    cpp: `#include <iostream>
#include <stack>
#include <string>
using namespace std;

bool isBalanced(const string& s) {
    stack<char> st;
    for (char ch : s) {                                        //@scan
        if (ch == '(' || ch == '[' || ch == '{') {
            st.push(ch);                                       //@open
        } else if (ch == ')' || ch == ']' || ch == '}') {
            char want = ch == ')' ? '(' : ch == ']' ? '[' : '{';
            if (st.empty() || st.top() != want) return false;  //@mismatch
            st.pop();                                          //@match
        }
    }
    return st.empty();                                         //@final
}

int main() {
    cout << boolalpha << isBalanced("{[()()]}") << " " << isBalanced("([)]") << endl;
}`,
    java: `import java.util.ArrayDeque;
import java.util.Deque;

public class Balanced {
    static boolean isBalanced(String s) {
        Deque<Character> st = new ArrayDeque<>();
        for (char ch : s.toCharArray()) {                              //@scan
            if (ch == '(' || ch == '[' || ch == '{') {
                st.push(ch);                                           //@open
            } else if (ch == ')' || ch == ']' || ch == '}') {
                char want = ch == ')' ? '(' : ch == ']' ? '[' : '{';
                if (st.isEmpty() || st.peek() != want) return false;   //@mismatch
                st.pop();                                              //@match
            }
        }
        return st.isEmpty();                                           //@final
    }

    public static void main(String[] args) {
        System.out.println(isBalanced("{[()()]}") + " " + isBalanced("([)]"));
    }
}`,
  },
  lineNotes: {
    scan: 'Read the next character; anything that is not a bracket is simply skipped.',
    open: 'An opening bracket waits on the stack until its partner arrives.',
    mismatch: 'A closing bracket must match the most recent unmatched opener — the top of the stack.',
    match: 'The pair is complete; remove the opener from the stack.',
    final: 'Leftover openers mean some brackets were never closed.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: bracketMisconceptions },
  practice: (rng) => [
    { id: 'bal-mcq-1', type: 'mcq', prompt: 'Why is a single counter not enough to check "([)]"?', options: ['The counter would overflow', 'The counter ignores bracket types and nesting order', 'Counters cannot be negative', 'It is enough'], answer: 1, explanation: 'A counter sees two openers and two closers and says "balanced", but the pairs cross. A stack remembers which opener is innermost.', hint: 'Track which bracket each closer should match.' },
    { id: 'bal-mcq-2', type: 'mcq', prompt: 'What is the maximum stack size while checking "(()(()))"?', options: ['2', '3', '4', '8'], answer: 1, explanation: 'The deepest nesting is three levels: ( ( ( … at positions 0, 3, 4.', hint: 'Track the stack size after each character.' , check: (q) => Math.max(...traceBalanced('(()(()))').map((s) => s.vars.stack?.length ?? 0)) === Number(q.options[q.answer]) },
    { id: 'bal-out-1', type: 'predict-output', prompt: 'What does is_balanced("{[]}(") return, and why?', options: ['True — all pairs match', 'False — the last "(" is never closed', 'False — wrong nesting', 'It raises an error'], answer: 1, explanation: 'Everything matches until the end, but the stack still holds "(" — so the final emptiness check fails.', hint: 'What is left on the stack at the end?', check: () => traceBalanced('{[]}(').at(-1).state.result === false },
    predictNext({
      id: 'bal-next-1', trace: (i) => traceBalanced(i.text), input: { text: '[(])' }, rng,
      randomInput: (r) => ({ text: randomBrackets(r) }),
      inputLabel: (i) => `"${i.text}"`,
      // The next character is a closing bracket: does it match the stack top?
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 0 && steps[k + 1]?.line === 'mismatch' ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: bracketMisconceptions,
    }),
    { id: 'bal-mcq-3', type: 'mcq', prompt: 'At which position (0-based) does checking "(a]b)" fail?', options: ['0', '2', '4', 'It does not fail'], answer: 1, explanation: "At position 2, ']' arrives but the stack top is '('.", hint: 'Ignore the letters.' , check: (q) => traceBalanced('(a]b)').find((s) => s.message.includes('NOT balanced')).vars.i === Number(q.options[q.answer]) },
    { id: 'bal-err-1', type: 'find-error', prompt: 'This checker says "((" is balanced. Which line is wrong?', code: `def is_balanced(s):
    pairs = {')': '(', ']': '[', '}': '{'}
    stack = []
    for ch in s:
        if ch in '([{':
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack[-1] != pairs[ch]:
                return False
            stack.pop()
    return True`, options: ['stack.append(ch)', 'if not stack or stack[-1] != pairs[ch]:', 'stack.pop()', 'return True'], answer: 3, explanation: 'Unclosed openers remain on the stack. The function must return `not stack` (True only when empty).', hint: 'What is on the stack after "(("?' },
  ],
};

export default [stackImplementation, balancedParentheses];
