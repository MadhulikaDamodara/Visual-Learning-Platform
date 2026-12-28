import { traceCircularQueue, traceQueueOps } from '../algorithms/stackQueue';
import { CircularQueueView, QueueView } from '../engine/views/StructureViews';
import { intField, opsField } from '../engine/fields';
import { pickOne, predictNext, shuffled, traceState } from '../practice/generators';

// ── Practice helpers (Stage 1 audit ED-01 / ED-02) ──────────────────────────
const opsLabel = (ops) => ops.map((o) => (o.arg === undefined ? o.op : `${o.op} ${o.arg}`)).join(', ');
/** Random operations with distinct values (so every value is traceable), starting with an enqueue. */
const randomQueueOps = (rng, count, withPeek = true) => {
  const values = shuffled(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  return Array.from({ length: count }, (_, k) => {
    const x = rng();
    return k === 0 || x < 0.55 ? { op: 'enqueue', arg: values.pop() } : { op: withPeek && x > 0.9 ? 'peek' : 'dequeue' };
  });
};
const beforeLines = (lines) => (steps, rng) => {
  const idx = steps.map((s, k) => (k > 0 && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0);
  return idx.length ? pickOne(rng, idx) : -1;
};
function queueMisconceptions({ cur, next }) {
  const q = next.state.items; // contents before the next operation's effect
  const op = next.vars.op;
  if (next.line === 'empty-check') {
    return [
      q.length ? `${op}: the queue is empty → UNDERFLOW. Nothing to ${op === 'dequeue' ? 'remove' : 'read'}.` : `${op}: the queue is not empty (size 1).`,
      q.length ? `${op}: the queue is not empty (size ${q.length + 1}).` : null,
      q.length ? `Remove and return the front element ${q.at(-1)} — the element that has waited longest.` : null, // LIFO thinking
      q.length ? `Peek returns the front element ${q[0]} without removing it.` : null,
    ];
  }
  // next is the dequeue / peek itself (the check already passed): use the contents before it
  const before = cur.state.items;
  const last = before.at(-1);
  return [
    `Remove and return the front element ${last} — the element that has waited longest.`, // takes the newest (stack behaviour)
    op === 'dequeue' ? `Peek returns the front element ${before[0]} without removing it.` : `Remove and return the front element ${before[0]} — the element that has waited longest.`, // confuses dequeue and peek
    `Peek returns the front element ${last} without removing it.`,
  ];
}

function circularMisconceptions({ next }) {
  const { front, size, k } = next.vars;
  const wrapNote = (f, s) => (f + s >= k ? ' ← wrapped around to the start!' : '');
  if (next.line === 'rear') {
    return [
      `rear = (front + size) % k = (${front} + ${size}) % ${k} = ${front + size}${wrapNote(front, size)}.`, // forgets the modulo
      `rear = (front + size) % k = (${front} + ${size + 1}) % ${k} = ${(front + size + 1) % k}${wrapNote(front, size + 1)}.`, // off by one
      `rear = (front + size) % k = (0 + ${size}) % ${k} = ${size % k}${wrapNote(0, size)}.`, // ignores front
    ];
  }
  // next.line === 'advance': vars hold the values AFTER advancing
  const old = (front - 1 + k) % k;
  const wrapped = (o) => (o + 1 === k ? ' ← wrapped around!' : '');
  return [
    `front = (${old} + 1) % ${k} = ${old + 1}${wrapped(old)}; size = ${size}. No elements are shifted — that is the point of a circular queue.`, // forgets the modulo
    `front = (${old} + 1) % ${k} = ${front}${wrapped(old)}; size = ${size + 1}. No elements are shifted — that is the point of a circular queue.`, // forgets to shrink
    `front = (${old} + 1) % ${k} = ${old}${wrapped(old)}; size = ${size}. No elements are shifted — that is the point of a circular queue.`, // forgets to advance
  ];
}

export const simpleQueue = {
  topicId: 'queue',
  subtopicId: 'simple-queue',
  title: 'Simple Queue',
  summary: 'A First-In-First-Out line: enqueue at the rear, dequeue from the front.',
  content: {
    introduction: `A **queue** stores elements in arrival order. New elements join at the **rear** (enqueue) and leave from the **front** (dequeue), so the element that has waited longest is served first: **FIFO** (First In, First Out).

Operations: **enqueue(x)**, **dequeue()**, **peek()/front()**, **isEmpty()** — all O(1) with a suitable implementation (a linked list, a deque, or a circular array).`,
    motivation: 'Queues model fairness and buffering: anything that must be processed in the order it arrived. They are also the engine of breadth-first search.',
    realWorld: ['Print queues and task schedulers', 'Message queues between services (RabbitMQ, Kafka topics)', 'Keyboard/network buffers', 'Breadth-first search in graphs', 'Customer-service call queues'],
    concepts: ['FIFO order', 'Front and rear', 'Underflow on an empty queue', 'Why a plain array with "remove from index 0" is O(n)', 'collections.deque / ArrayDeque / std::queue'],
    howItWorks: ['enqueue(x): append x at the rear.', 'dequeue(): if empty report underflow; otherwise remove and return the front element.', 'peek(): return the front element without removing it.'],
    complexity: {
      rows: [
        { label: 'enqueue', value: 'O(1)', note: 'Append at the rear.' },
        { label: 'dequeue', value: 'O(1)', note: 'With a linked list, deque or circular array. (O(n) if you shift a plain array!)' },
        { label: 'peek', value: 'O(1)', note: 'Read the front.' },
        { label: 'Space', value: 'O(n)', note: 'One slot per element.' },
      ],
      properties: ['FIFO', 'Insert at one end, remove at the other'],
    },
    advantages: ['Fair, predictable ordering', 'O(1) operations with the right implementation', 'Decouples producers from consumers (buffering)'],
    limitations: ['No access to the middle', 'Naive array implementation makes dequeue O(n)', 'Unbounded queues can grow without limit if consumers are slow'],
    mistakes: [
      { mistake: 'Implementing dequeue with list.pop(0) in Python.', fix: 'pop(0) shifts every element: O(n). Use collections.deque and popleft().' },
      { mistake: 'Confusing front and rear.', fix: 'Elements are ADDED at the rear and REMOVED from the front.' },
      { mistake: 'Dequeuing without checking for empty.', fix: 'Check isEmpty first and handle underflow.' },
    ],
  },
  visual: {
    fields: [opsField('ops', 'Operations', { enqueue: 1, dequeue: 0, peek: 0 }, { maxOps: 12 })],
    defaults: { ops: [{ op: 'enqueue', arg: 5 }, { op: 'enqueue', arg: 12 }, { op: 'enqueue', arg: 8 }, { op: 'dequeue' }, { op: 'peek' }, { op: 'enqueue', arg: 3 }, { op: 'dequeue' }] },
    presets: [
      { label: 'Basic FIFO', input: { ops: [{ op: 'enqueue', arg: 5 }, { op: 'enqueue', arg: 12 }, { op: 'enqueue', arg: 8 }, { op: 'dequeue' }, { op: 'peek' }, { op: 'enqueue', arg: 3 }, { op: 'dequeue' }] } },
      { label: 'Underflow', input: { ops: [{ op: 'enqueue', arg: 1 }, { op: 'dequeue' }, { op: 'dequeue' }] } },
      { label: 'Order is preserved', input: { ops: [{ op: 'enqueue', arg: 1 }, { op: 'enqueue', arg: 2 }, { op: 'enqueue', arg: 3 }, { op: 'dequeue' }, { op: 'dequeue' }, { op: 'dequeue' }] } },
    ],
    trace: ({ ops }) => traceQueueOps(ops),
    View: QueueView,
    legend: [{ mark: 'found', label: 'Just enqueued' }, { mark: 'compare', label: 'Front being checked' }, { mark: 'active', label: 'Peeked' }],
  },
  code: {
    pseudo: `procedure enqueue(Q, x)
  add x at the rear of Q                    //@enqueue

function dequeue(Q)
  if Q is empty then error "underflow"      //@empty-check
  remove and return the front of Q          //@dequeue

function peek(Q)
  if Q is empty then error "empty"          //@empty-check
  return the front of Q                     //@peek`,
    python: `from collections import deque

q = deque()


def enqueue(x):
    q.append(x)                     #@enqueue


def dequeue():
    if not q:                       #@empty-check
        raise IndexError("queue underflow")
    return q.popleft()              #@dequeue


def peek():
    if not q:                       #@empty-check
        raise IndexError("queue is empty")
    return q[0]                     #@peek


enqueue(5); enqueue(12); enqueue(8)
print(dequeue(), peek())`,
    cpp: `#include <iostream>
#include <queue>
#include <stdexcept>
using namespace std;

queue<int> q;

void enqueue(int x) {
    q.push(x);                                  //@enqueue
}

int dequeue() {
    if (q.empty())                              //@empty-check
        throw underflow_error("queue underflow");
    int x = q.front(); q.pop();                 //@dequeue
    return x;
}

int peek() {
    if (q.empty())                              //@empty-check
        throw underflow_error("queue is empty");
    return q.front();                           //@peek
}

int main() {
    enqueue(5); enqueue(12); enqueue(8);
    int first = dequeue();
    cout << first << " " << peek() << endl;
}`,
    java: `import java.util.ArrayDeque;

public class SimpleQueue {
    static ArrayDeque<Integer> q = new ArrayDeque<>();

    static void enqueue(int x) {
        q.addLast(x);                                   //@enqueue
    }

    static int dequeue() {
        if (q.isEmpty())                                //@empty-check
            throw new IllegalStateException("queue underflow");
        return q.removeFirst();                         //@dequeue
    }

    static int peek() {
        if (q.isEmpty())                                //@empty-check
            throw new IllegalStateException("queue is empty");
        return q.peekFirst();                           //@peek
    }

    public static void main(String[] args) {
        enqueue(5); enqueue(12); enqueue(8);
        int first = dequeue();
        System.out.println(first + " " + peek());
    }
}`,
  },
  lineNotes: {
    enqueue: 'New elements always join at the rear.',
    'empty-check': 'There must be something at the front before we read or remove it.',
    dequeue: 'Remove the element that has been waiting longest — the front.',
    peek: 'Look at the front without removing it.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: queueMisconceptions },
  practice: (rng) => [
    { id: 'q-mcq-1', type: 'mcq', prompt: 'enqueue 4, enqueue 7, dequeue, enqueue 2, dequeue — what is at the front now?', options: ['4', '7', '2', 'The queue is empty'], answer: 2, explanation: '[4] → [4,7] → [7] → [7,2] → [2]. Front = 2.', hint: 'Remove from the front, add at the rear.', check: () => traceQueueOps([{ op: 'enqueue', arg: 4 }, { op: 'enqueue', arg: 7 }, { op: 'dequeue' }, { op: 'enqueue', arg: 2 }, { op: 'dequeue' }]).at(-1).state.items[0] === 2 },
    { id: 'q-mcq-2', type: 'mcq', prompt: 'Why is Python\'s list.pop(0) a poor way to dequeue?', options: ['It removes the wrong element', 'It shifts all remaining elements: O(n)', 'It is not allowed on lists', 'It uses recursion'], answer: 1, explanation: 'Removing index 0 moves every other element left. collections.deque.popleft() is O(1).', hint: 'What happens to the remaining elements?' },
    { id: 'q-mcq-3', type: 'mcq', prompt: 'Which algorithm is built on a queue?', options: ['Depth-first search', 'Breadth-first search', 'Binary search', 'Quick sort'], answer: 1, explanation: 'BFS visits vertices in the order they were discovered — FIFO.', hint: 'Which search explores level by level?' },
    traceState({
      id: 'q-trace-1', trace: (i) => traceQueueOps(i.ops), input: { ops: [{ op: 'enqueue', arg: 9 }, { op: 'enqueue', arg: 1 }, { op: 'enqueue', arg: 6 }, { op: 'dequeue' }, { op: 'enqueue', arg: 3 }, { op: 'dequeue' }, { op: 'dequeue' }] }, rng,
      randomInput: (r) => { const [a, b, c, d] = shuffled(r, [1, 2, 3, 4, 5, 6, 7, 8, 9]); return { ops: [{ op: 'enqueue', arg: a }, { op: 'enqueue', arg: b }, { op: 'enqueue', arg: c }, { op: 'dequeue' }, { op: 'enqueue', arg: d }, { op: 'dequeue' }, { op: 'dequeue' }] }; },
      pick: (s) => s.at(-1), select: (s) => s.state.output,
      prompt: (i) => `${opsLabel(i.ops)}. Type the dequeued values in order.`,
      explanation: (i) => `FIFO: elements leave in arrival order — ${traceQueueOps(i.ops).at(-1).state.output.join(', ')}.`,
      hint: 'First in, first out: the value that has waited longest leaves first.',
    }),
    predictNext({
      id: 'q-next-1', trace: (i) => traceQueueOps(i.ops), input: { ops: [{ op: 'enqueue', arg: 3 }, { op: 'enqueue', arg: 5 }, { op: 'dequeue' }, { op: 'dequeue' }, { op: 'dequeue' }] }, rng,
      randomInput: (r) => ({ ops: randomQueueOps(r, 6) }),
      inputLabel: (i) => opsLabel(i.ops),
      stateLabel: (cur) => `Queue (front → rear) after this step: [${cur.state.items.join(', ')}].`,
      pickIndex: beforeLines(['empty-check', 'dequeue', 'peek']),
      misconceptions: queueMisconceptions,
    }),
    { id: 'q-err-1', type: 'find-error', prompt: 'This "queue" returns elements in the wrong order. Which line is the bug?', code: `q = []
def enqueue(x):
    q.append(x)
def dequeue():
    if not q:
        raise IndexError("underflow")
    return q.pop()`, options: ['q.append(x)', 'if not q:', 'raise IndexError("underflow")', 'return q.pop()'], answer: 3, explanation: 'pop() removes the LAST element — that is stack (LIFO) behaviour. A queue must remove the first element (use deque.popleft()).', hint: 'Which end does list.pop() remove from?' },
  ],
};

export const circularQueue = {
  topicId: 'queue',
  subtopicId: 'circular-queue',
  title: 'Circular Queue',
  summary: 'A fixed array whose indices wrap around, giving O(1) enqueue and dequeue without shifting.',
  content: {
    introduction: `A **circular queue** (ring buffer) stores a queue in a **fixed-size array** and treats the array as if its end were joined to its start.

It keeps a **front** index and a **size**. The next free slot is **(front + size) mod capacity**, and dequeue simply advances front with **front = (front + 1) mod capacity**. Because indices wrap around, the space freed at the start is reused — no element is ever shifted.`,
    motivation: 'A plain array queue either shifts elements on every dequeue (O(n)) or wastes the space at the front forever. The modulo trick fixes both, giving O(1) operations with a fixed memory footprint — ideal for buffers in operating systems, audio and networking.',
    realWorld: ['Keyboard and serial-port buffers in operating systems', 'Audio/video streaming buffers', 'Network packet queues in routers', 'Logging the last N events (overwrite-oldest ring buffers)'],
    concepts: ['Modulo arithmetic for wrap-around', 'front and size (or front and rear) indices', 'Distinguishing full from empty (keeping a size counter)', 'Fixed capacity: overflow when full'],
    howItWorks: ['Keep buf[0..k−1], front = 0, size = 0.', 'enqueue(x): if size = k the queue is full; else write x at (front + size) mod k and increase size.', 'dequeue(): if size = 0 it is empty; else read buf[front], set front = (front + 1) mod k, decrease size.'],
    complexity: {
      rows: [
        { label: 'enqueue', value: 'O(1)', note: 'One modulo and one write.' },
        { label: 'dequeue', value: 'O(1)', note: 'No shifting — only the front index moves.' },
        { label: 'isFull / isEmpty', value: 'O(1)', note: 'Compare size with 0 or k.' },
        { label: 'Space', value: 'O(k)', note: 'Fixed capacity allocated up front.' },
      ],
      properties: ['FIFO', 'Fixed capacity', 'No shifting'],
    },
    advantages: ['True O(1) operations with a plain array', 'Fixed, predictable memory — great for embedded and real-time systems', 'Cache friendly'],
    limitations: ['Capacity must be chosen in advance', 'Full vs empty is ambiguous if you track only front and rear (needs a size counter or one wasted slot)'],
    mistakes: [
      { mistake: 'Writing rear = rear + 1 without the modulo.', fix: 'The index runs past the end of the array. Always wrap: (rear + 1) % k.' },
      { mistake: 'Using front == rear to mean both "empty" and "full".', fix: 'Keep a size counter (as here) or leave one slot unused.' },
      { mistake: 'Shifting elements left after a dequeue.', fix: 'Not needed — that defeats the purpose. Just advance front.' },
    ],
  },
  visual: {
    fields: [
      intField('capacity', 'Capacity k', { min: 2, max: 8 }),
      opsField('ops', 'Operations', { enqueue: 1, dequeue: 0 }, { maxOps: 14 }),
    ],
    defaults: { capacity: 4, ops: [{ op: 'enqueue', arg: 10 }, { op: 'enqueue', arg: 20 }, { op: 'enqueue', arg: 30 }, { op: 'dequeue' }, { op: 'dequeue' }, { op: 'enqueue', arg: 40 }, { op: 'enqueue', arg: 50 }, { op: 'enqueue', arg: 60 }] },
    presets: [
      { label: 'Wrap-around', input: { capacity: 4, ops: [{ op: 'enqueue', arg: 10 }, { op: 'enqueue', arg: 20 }, { op: 'enqueue', arg: 30 }, { op: 'dequeue' }, { op: 'dequeue' }, { op: 'enqueue', arg: 40 }, { op: 'enqueue', arg: 50 }, { op: 'enqueue', arg: 60 }] } },
      { label: 'Full queue', input: { capacity: 3, ops: [{ op: 'enqueue', arg: 1 }, { op: 'enqueue', arg: 2 }, { op: 'enqueue', arg: 3 }, { op: 'enqueue', arg: 4 }] } },
      { label: 'Empty queue', input: { capacity: 3, ops: [{ op: 'enqueue', arg: 7 }, { op: 'dequeue' }, { op: 'dequeue' }] } },
    ],
    trace: ({ capacity, ops }) => traceCircularQueue(ops, capacity),
    View: CircularQueueView,
    legend: [{ mark: 'active', label: 'Index being computed / new front' }, { mark: 'found', label: 'Just enqueued' }, { mark: 'compare', label: 'Front being read' }, { mark: 'eliminated', label: 'Just dequeued' }],
  },
  code: {
    pseudo: `structure CircularQueue(k)
  buf ← array of k slots; front ← 0; size ← 0

procedure enqueue(x)
  if size = k then error "full"                  //@full-check
  rear ← (front + size) mod k                    //@rear
  buf[rear] ← x; size ← size + 1                 //@enqueue

function dequeue()
  if size = 0 then error "empty"                 //@empty-check
  x ← buf[front]                                 //@dequeue
  front ← (front + 1) mod k; size ← size − 1     //@advance
  return x`,
    python: `class CircularQueue:
    def __init__(self, k):
        self.buf = [None] * k
        self.k = k
        self.front = 0
        self.size = 0

    def enqueue(self, x):
        if self.size == self.k:                    #@full-check
            raise OverflowError("queue is full")
        rear = (self.front + self.size) % self.k   #@rear
        self.buf[rear] = x                         #@enqueue
        self.size += 1

    def dequeue(self):
        if self.size == 0:                         #@empty-check
            raise IndexError("queue is empty")
        x = self.buf[self.front]                   #@dequeue
        self.buf[self.front] = None
        self.front = (self.front + 1) % self.k     #@advance
        self.size -= 1
        return x


cq = CircularQueue(4)
for v in (10, 20, 30):
    cq.enqueue(v)
print(cq.dequeue(), cq.dequeue())
for v in (40, 50, 60):
    cq.enqueue(v)
print(cq.dequeue())   # same output as the C++ and Java versions: 30`,
    cpp: `#include <iostream>
#include <stdexcept>
#include <vector>
using namespace std;

class CircularQueue {
    vector<int> buf;
    int k, front = 0, size = 0;
public:
    explicit CircularQueue(int cap) : buf(cap), k(cap) {}
    void enqueue(int x) {
        if (size == k)                                 //@full-check
            throw overflow_error("queue is full");
        int rear = (front + size) % k;                 //@rear
        buf[rear] = x;                                 //@enqueue
        size++;
    }
    int dequeue() {
        if (size == 0)                                 //@empty-check
            throw underflow_error("queue is empty");
        int x = buf[front];                            //@dequeue
        front = (front + 1) % k;                       //@advance
        size--;
        return x;
    }
};

int main() {
    CircularQueue cq(4);
    cq.enqueue(10); cq.enqueue(20); cq.enqueue(30);
    int a = cq.dequeue();
    int b = cq.dequeue();
    cout << a << " " << b << endl;
    cq.enqueue(40); cq.enqueue(50); cq.enqueue(60);
    cout << cq.dequeue() << endl;
}`,
    java: `public class CircularQueue {
    private final int[] buf;
    private int front = 0, size = 0;

    CircularQueue(int k) { buf = new int[k]; }

    void enqueue(int x) {
        if (size == buf.length)                         //@full-check
            throw new IllegalStateException("queue is full");
        int rear = (front + size) % buf.length;         //@rear
        buf[rear] = x;                                  //@enqueue
        size++;
    }

    int dequeue() {
        if (size == 0)                                  //@empty-check
            throw new IllegalStateException("queue is empty");
        int x = buf[front];                             //@dequeue
        front = (front + 1) % buf.length;               //@advance
        size--;
        return x;
    }

    public static void main(String[] args) {
        CircularQueue cq = new CircularQueue(4);
        cq.enqueue(10); cq.enqueue(20); cq.enqueue(30);
        System.out.println(cq.dequeue() + " " + cq.dequeue());
        cq.enqueue(40); cq.enqueue(50); cq.enqueue(60);
        System.out.println(cq.dequeue());
    }
}`,
  },
  lineNotes: {
    'full-check': 'All k slots are in use — a fixed-size queue cannot accept more.',
    rear: 'The first free slot is size positions after front, wrapping around with modulo k.',
    enqueue: 'Store the value and count it.',
    'empty-check': 'Nothing to dequeue when size is 0.',
    dequeue: 'The front slot holds the oldest element.',
    advance: 'Move front forward one slot, wrapping to 0 after the last index. Nothing is shifted.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: circularMisconceptions },
  practice: (rng) => [
    { id: 'cq-mcq-1', type: 'mcq', prompt: 'Capacity k = 5, front = 3, size = 4. At which index does the next enqueue write?', options: ['7', '2', '4', '0'], answer: 1, explanation: '(front + size) mod k = (3 + 4) mod 5 = 2.', hint: 'Use (front + size) mod k.' , check: (q) => { const ops = [1, 2, 3].map((v) => ({ op: 'enqueue', arg: v })).concat([{ op: 'dequeue' }, { op: 'dequeue' }, { op: 'dequeue' }], [4, 5, 6, 7, 8].map((v) => ({ op: 'enqueue', arg: v }))); const s = traceCircularQueue(ops, 5).filter((x) => x.line === 'rear').at(-1); return s.vars.front === 3 && s.vars.size === 4 && s.vars.rear === Number(q.options[q.answer]); } },
    { id: 'cq-mcq-2', type: 'mcq', prompt: 'What is the main advantage of a circular queue over a plain array queue that shifts on dequeue?', options: ['It can grow without limit', 'Dequeue is O(1) because nothing is shifted', 'It sorts the elements', 'It uses less than O(k) memory'], answer: 1, explanation: 'Only the front index moves, so dequeue is constant time.', hint: 'What does dequeue change?' },
    { id: 'cq-mcq-3', type: 'mcq', prompt: 'Why does this implementation keep a size counter instead of only front and rear?', options: ['To make enqueue faster', 'Because front == rear could mean either empty or full', 'To sort the buffer', 'It is required by modulo arithmetic'], answer: 1, explanation: 'With only two indices, a full and an empty queue look identical. A size counter (or one wasted slot) disambiguates.', hint: 'Draw a full queue and an empty one.' },
    traceState({
      id: 'cq-trace-1', trace: (i) => traceCircularQueue(i.ops, 3), input: { ops: [{ op: 'enqueue', arg: 1 }, { op: 'enqueue', arg: 2 }, { op: 'dequeue' }, { op: 'enqueue', arg: 3 }, { op: 'enqueue', arg: 4 }, { op: 'dequeue' }, { op: 'enqueue', arg: 5 }] }, rng,
      randomInput: (r) => ({ ops: randomQueueOps(r, 7, false) }),
      // Only inputs that end with a full buffer, so the answer is three numbers.
      pick: (s) => (s.at(-1).state.buffer.every((x) => x !== null) && s.some((x) => x.message.includes('wrapped')) ? s.at(-1) : null), select: (s) => s.state.buffer,
      prompt: (i) => `k = 3: ${opsLabel(i.ops)}. Type the final buffer contents from index 0 to 2.`,
      explanation: (i) => traceCircularQueue(i.ops, 3).filter((x) => x.line === 'enqueue' || x.line === 'advance' || x.line === 'full-check').map((x) => x.message.replace(' No elements are shifted — that is the point of a circular queue.', '')).join(' '),
      hint: 'Track front and size after each step; the next write goes to (front + size) % 3.',
    }),
    predictNext({
      id: 'cq-next-1', trace: (i) => traceCircularQueue(i.ops, i.k), input: { k: 2, ops: [{ op: 'enqueue', arg: 8 }, { op: 'dequeue' }, { op: 'enqueue', arg: 6 }, { op: 'enqueue', arg: 7 }] }, rng,
      randomInput: (r) => ({ k: 3, ops: randomQueueOps(r, 7, false) }),
      inputLabel: (i) => `k = ${i.k}; ${opsLabel(i.ops)}`,
      stateLabel: (cur) => `Buffer after this step: [${cur.state.buffer.map((x) => (x === null ? '·' : x)).join(', ')}], front = ${cur.vars.front}, size = ${cur.vars.size}${cur.line === 'dequeue' ? ' (front and size are not updated yet)' : ''}.`,
      pickIndex: beforeLines(['rear', 'advance']),
      misconceptions: circularMisconceptions,
    }),
    { id: 'cq-err-1', type: 'find-error', prompt: 'This circular queue crashes with an index error after a few operations. Which line is the bug?', code: `def enqueue(self, x):
    if self.size == self.k:
        raise OverflowError("full")
    rear = self.front + self.size
    self.buf[rear] = x
    self.size += 1`, options: ['if self.size == self.k:', 'rear = self.front + self.size', 'self.buf[rear] = x', 'self.size += 1'], answer: 1, explanation: 'Without "% self.k" the index runs past the end of the buffer instead of wrapping to 0.', hint: 'What if front = 2, size = 2, k = 3?' },
  ],
};

export default [simpleQueue, circularQueue];
