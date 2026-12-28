import { traceFractionalKnapsack, traceHuffman } from '../algorithms/greedyMore';
import ArrayView from '../engine/views/ArrayView';
import { BstView } from '../engine/views/StructureViews';
import { intField, itemsField, textField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const itemsLabel = (items) => items.map(([v, w]) => `${v}:${w}`).join(', ');
const fmt = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(2).replace(/0+$/, '').replace(/\.$/, ''));
const CLASSIC = [[60, 10], [100, 20], [120, 30]];

// ── Fractional knapsack ─────────────────────────────────────────────────────
function fkMisconceptions({ next, steps, i, input }) {
  if (next.line !== 'whole' && next.line !== 'part') return [];
  const out = [];
  const k = next.vars.i;
  const [value, weight] = input.items[k];
  const prior = steps.slice(1, i + 1).filter((s) => s.line === 'whole');
  const totalBefore = prior.reduce((sum, s) => sum + input.items[s.vars.i][0], 0);
  const roomBefore = input.capacity - prior.reduce((sum, s) => sum + input.items[s.vars.i][1], 0);
  if (next.line === 'part') {
    out.push(`Item ${k} (value ${value}, weight ${weight}) fits completely: take all of it. Value ${totalBefore + value}, room left ${roomBefore - weight}.`); // ignores the capacity
  }
  if (next.line === 'whole') {
    out.push(`Item ${k} (value ${value}, weight ${weight}) fits completely: take all of it. Value ${totalBefore + value}, room left ${roomBefore}.`); // forgets to reduce the room
  }
  // sorts by value instead of value per weight: picks the most valuable remaining item
  const used = new Set(prior.map((s) => s.vars.i));
  const byValue = input.items.map(([v, w], j) => ({ j, v, w })).filter((x) => !used.has(x.j)).sort((a, b) => b.v - a.v || a.j - b.j)[0];
  if (byValue && byValue.j !== k && byValue.w <= roomBefore) {
    out.push(`Item ${byValue.j} (value ${byValue.v}, weight ${byValue.w}) fits completely: take all of it. Value ${totalBefore + byValue.v}, room left ${roomBefore - byValue.w}.`);
  }
  return out;
}

export const fractionalKnapsack = {
  topicId: 'greedy',
  subtopicId: 'fractional-knapsack',
  title: 'Fractional Knapsack (Greedy by Value per Weight)',
  summary: 'When items can be split, taking the best value-per-kilogram first is optimal — unlike the 0/1 knapsack.',
  content: {
    introduction: `In the **fractional knapsack** problem each item has a **value** and a **weight**, the knapsack holds a **capacity**, and you may take **any fraction** of an item (think of gold dust or rice, not a laptop).

The greedy rule is optimal: **sort by value per unit of weight** (value ÷ weight) and take items in that order — whole while they fit, then a **fraction** of the next one to fill the remaining space exactly.

Why is greedy correct here? If an optimal solution used some weight on a lower-ratio item while a higher-ratio item was not fully taken, swapping that weight to the higher-ratio item would increase the value — a contradiction (an **exchange argument**).

The **0/1 knapsack** (items cannot be split) breaks this argument: greedy by ratio can be far from optimal there, and dynamic programming is needed (see *0/1 Knapsack*).`,
    motivation: 'It is the cleanest example of a greedy algorithm that is provably optimal, and — next to the 0/1 knapsack — of how a small change in the problem (divisibility) decides between greedy and dynamic programming.',
    realWorld: ['Loading divisible goods (fuel, grain, liquids) by value density', 'Allocating a budget across investments that scale linearly', 'Filling bandwidth or storage with the most valuable data per byte', 'Linear-programming relaxations of harder problems'],
    concepts: ['Value density (value ÷ weight)', 'Greedy choice', 'Exchange argument', 'At most one item is split', 'Fractional vs 0/1 knapsack', 'O(n log n) for sorting'],
    howItWorks: ['Compute value ÷ weight for every item and sort, highest first.', 'Take each item completely while it fits.', 'Take the fraction (room left ÷ weight) of the first item that does not fit; the knapsack is then full.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n log n)', note: 'Sorting dominates; the fill is O(n).' },
        { label: 'Space', value: 'O(n)', note: 'The sorted order.' },
        { label: 'Split items', value: '≤ 1', note: 'Only the last item taken can be partial.' },
      ],
      properties: ['Greedy', 'Optimal for divisible items', 'Not optimal for the 0/1 version'],
    },
    advantages: ['Simple and fast', 'Provably optimal', 'Gives an upper bound for the 0/1 knapsack (used in branch and bound)'],
    limitations: ['Only for divisible items', 'Real-world constraints (minimum amounts, discounts) break the linearity'],
    mistakes: [
      { mistake: 'Sorting by value (or by lightest weight) instead of value ÷ weight.', fix: 'A valuable but very heavy item can be a poor choice; density is what matters.' },
      { mistake: 'Using greedy for the 0/1 knapsack.', fix: '0/1 needs DP: e.g. items 60:10, 100:20, 120:30 with capacity 50 → greedy by ratio gets 160, the optimum is 220.' },
      { mistake: 'Taking the whole item that does not fit.', fix: 'Only room ÷ weight of it fits.' },
    ],
  },
  visual: {
    fields: [itemsField('items', 'Items (value:weight)', { maxItems: 6 }), intField('capacity', 'Capacity', { min: 1, max: 200 })],
    defaults: { items: CLASSIC, capacity: 50 },
    presets: [
      { label: 'Classic: 60:10, 100:20, 120:30, capacity 50', input: { items: CLASSIC, capacity: 50 } },
      { label: 'Heavy and valuable is not best', input: { items: [[100, 50], [30, 5], [40, 10]], capacity: 30 } },
      { label: 'Everything fits', input: { items: [[10, 2], [20, 3]], capacity: 10 } },
      { label: 'Equal ratios', input: { items: [[20, 10], [40, 20], [10, 5]], capacity: 25 } },
    ],
    random: () => ({ items: Array.from({ length: 4 }, () => [randInt(Math.random, 5, 90), randInt(Math.random, 2, 25)]), capacity: randInt(Math.random, 10, 50) }),
    trace: ({ items, capacity }) => traceFractionalKnapsack(items, capacity),
    View: ArrayView,
    legend: [{ mark: 'active', label: 'Item being taken' }, { mark: 'found', label: 'Taken completely' }, { mark: 'compare', label: 'Taken in part' }],
  },
  code: {
    pseudo: `sort items by value / weight, highest first          //@sort
room ← capacity; total ← 0
for each item (v, w) in that order do
  if w ≤ room then take all: total += v; room −= w   //@whole
  else take room / w of it: total += v · room / w; stop   //@part
return total                                         //@done`,
    python: `def fractional_knapsack(items, capacity):
    order = sorted(items, key=lambda it: it[0] / it[1], reverse=True)   #@sort
    room, total = capacity, 0.0
    for value, weight in order:
        if weight <= room:
            total += value
            room -= weight                              #@whole
        else:
            total += value * room / weight
            break                                       #@part
    return total                                        #@done


print(fractional_knapsack([(60, 10), (100, 20), (120, 30)], 50))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

double fractionalKnapsack(vector<pair<int, int>> items, int capacity) {   // {value, weight}
    sort(items.begin(), items.end(), [](auto& a, auto& b) { return (double)a.first / a.second > (double)b.first / b.second; });   //@sort
    double total = 0; int room = capacity;
    for (auto [value, weight] : items) {
        if (weight <= room) { total += value; room -= weight; }          //@whole
        else { total += (double)value * room / weight; break; }           //@part
    }
    return total;                                                         //@done
}

int main() {
    cout << fractionalKnapsack({{60, 10}, {100, 20}, {120, 30}}, 50) << endl;
}`,
    java: `import java.util.*;

public class FractionalKnapsack {
    static double fractionalKnapsack(int[][] items, int capacity) {   // {value, weight}
        int[][] order = items.clone();
        Arrays.sort(order, (a, b) -> Double.compare((double) b[0] / b[1], (double) a[0] / a[1]));   //@sort
        double total = 0; int room = capacity;
        for (int[] it : order) {
            if (it[1] <= room) { total += it[0]; room -= it[1]; }             //@whole
            else { total += (double) it[0] * room / it[1]; break; }           //@part
        }
        return total;                                                         //@done
    }

    public static void main(String[] args) {
        System.out.println(fractionalKnapsack(new int[][] {{60, 10}, {100, 20}, {120, 30}}, 50));
    }
}`,
  },
  lineNotes: {
    sort: 'Best value per unit of weight first.',
    whole: 'The whole item fits: take all of it.',
    part: 'Only part fits: take exactly enough to fill the knapsack.',
    done: 'Greedy by density is optimal when items can be split.',
  },
  predict: { misconceptions: fkMisconceptions },
  practice: (rng) => [
    { id: 'fk-mcq-1', type: 'mcq', prompt: 'In which order does the greedy algorithm take items?', options: ['Highest value first', 'Lightest first', 'Highest value ÷ weight first', 'Input order'], answer: 2, explanation: 'Value density decides: every unit of capacity should carry as much value as possible.', hint: 'What is each kilogram worth?' },
    { id: 'fk-mcq-2', type: 'mcq', prompt: 'Items 60:10, 100:20, 120:30, capacity 50, fractions allowed. What is the maximum value?', options: ['160', '220', '240', '280'], answer: 2, explanation: 'Take 60 + 100 whole, then 20/30 of the 120 item: 60 + 100 + 80 = 240. (Without fractions the best is 220.)', hint: 'Run the classic preset.', check: () => traceFractionalKnapsack(CLASSIC, 50).at(-1).vars.total === 240 },
    { id: 'fk-mcq-3', type: 'mcq', prompt: 'Why does the same greedy rule fail for the 0/1 knapsack?', options: ['Sorting is too slow', 'Items cannot be split, so the leftover space may be wasted', 'Ratios are not defined', 'It does not fail'], answer: 1, explanation: 'Without splitting, a high-ratio item can block a better combination; DP is needed.', hint: 'What happens to the space left over?' },
    traceState({
      id: 'fk-trace-1', trace: (i) => traceFractionalKnapsack(i.items, i.capacity), input: { items: [[40, 10], [30, 5], [50, 25]], capacity: 25 }, rng,
      randomInput: (r) => ({ items: Array.from({ length: 3 }, () => [randInt(r, 2, 30) * 2, randInt(r, 1, 10) * 2]), capacity: randInt(r, 5, 25) * 2 }),
      pick: (s) => s.at(-1), select: (s) => [Math.round(s.vars.total)],
      prompt: (i) => `Items ${itemsLabel(i.items)} (value:weight), capacity ${i.capacity}, fractions allowed. What is the maximum total value, rounded to a whole number?`,
      explanation: (i) => `${fmt(traceFractionalKnapsack(i.items, i.capacity).at(-1).vars.total)}.`,
      hint: 'Sort by value ÷ weight; fill whole items, then a fraction.',
    }),
    predictNext({
      id: 'fk-next-1', trace: (i) => traceFractionalKnapsack(i.items, i.capacity), input: { items: [[60, 10], [100, 20], [120, 30], [30, 6]], capacity: 50 }, rng,
      randomInput: (r) => ({ items: Array.from({ length: 4 }, () => [randInt(r, 5, 90), randInt(r, 2, 20)]), capacity: randInt(r, 15, 40) }),
      inputLabel: (i) => `items ${itemsLabel(i.items)}, capacity ${i.capacity}`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k >= 2 && ['whole', 'part'].includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: fkMisconceptions,
    }),
    { id: 'fk-err-1', type: 'find-error', prompt: 'This greedy sometimes returns less than the optimum. Which line is wrong?', code: `order = sorted(items, key=lambda it: it[0], reverse=True)
room, total = capacity, 0.0
for value, weight in order:
    take = min(weight, room)
    total += value * take / weight
    room -= take`, options: ['order = sorted(items, key=lambda it: it[0], reverse=True)', 'take = min(weight, room)', 'total += value * take / weight', 'room -= take'], answer: 0, explanation: 'Sorting by value ignores weight. Sort by value / weight.', hint: 'What should the sort key be?' },
  ],
};

// ── Huffman coding ──────────────────────────────────────────────────────────
const weightOf = (label) => Number(String(label).split(':').at(-1));
const named = (label) => (String(label).includes(':') ? label : `tree ${label}`);
function huffMisconceptions({ cur, next }) {
  if (next.line !== 'merge') return [];
  const q = cur.state.lists[0].items;
  if (q.length < 3) return [];
  const msg = (a, b) => `Take the two lightest: ${named(a)} and ${named(b)}. Join them under a new node of weight ${weightOf(a)} + ${weightOf(b)} = ${weightOf(a) + weightOf(b)} (left = 0, right = 1).`;
  return [msg(q.at(-2), q.at(-1)), msg(q[0], q.at(-1))];   // the two heaviest; lightest with heaviest
}

export const huffman = {
  topicId: 'greedy',
  subtopicId: 'huffman-coding',
  title: 'Huffman Coding',
  summary: 'Build an optimal prefix-free code by repeatedly merging the two least frequent symbols, so common characters get short codes.',
  content: {
    introduction: `Fixed-length codes (like 8-bit ASCII) waste space when some characters are much more common than others. **Huffman coding** gives **frequent characters short codes** and rare characters long ones — while staying **prefix-free**: no code is the beginning of another, so a bit stream can be decoded without separators.

The codes come from a binary tree: each character is a **leaf**, a left edge is **0** and a right edge is **1**, and a character’s code is the path from the root.

The greedy construction:

1. Count the frequency of every character; each becomes a one-node tree.
2. Repeatedly take the **two lightest trees** from a **min-priority queue** and join them under a new node whose weight is their sum.
3. When one tree is left, it is the Huffman tree.

The total number of bits equals the **sum of the weights of all merged nodes**, and no prefix-free code can use fewer bits (Huffman’s optimality theorem, an exchange argument on the two rarest symbols).`,
    motivation: 'Huffman coding is a beautiful greedy algorithm built on a priority queue, and it is still inside real compressors (DEFLATE/ZIP, PNG, JPEG, MP3).',
    realWorld: ['ZIP / gzip (DEFLATE), PNG', 'JPEG and MP3 entropy coding', 'Fax and early modems', 'Teaching information theory: entropy as the limit of compression'],
    concepts: ['Variable-length codes', 'Prefix-free property', 'Code tree: left 0, right 1', 'Min-priority queue of trees', 'Greedy merge of the two lightest', 'Cost = Σ frequency × code length = Σ merged weights'],
    howItWorks: ['Count frequencies; put one leaf per character into a min-priority queue.', 'While more than one tree remains: remove the two lightest, join them under a new node (left = first removed), insert it back.', 'Read every leaf’s code from the root: left = 0, right = 1.'],
    complexity: {
      rows: [
        { label: 'Build the tree', value: 'O(k log k)', note: 'k distinct characters; k − 1 merges with a heap.' },
        { label: 'Encode the text', value: 'O(n)', note: 'One table lookup per character.' },
        { label: 'Space', value: 'O(k)', note: 'The tree and the code table.' },
      ],
      properties: ['Greedy', 'Optimal among prefix-free codes', 'Codes are not unique (ties), but the total length is'],
    },
    advantages: ['Optimal for symbol-by-symbol coding', 'Simple with a priority queue', 'Fast decoding by walking the tree'],
    limitations: ['The tree (or frequencies) must be stored with the data', 'Needs a whole number of bits per symbol — arithmetic coding can do better', 'Two passes: count first, then encode'],
    mistakes: [
      { mistake: 'Merging the heaviest trees, or the newest ones.', fix: 'Always the two LIGHTEST — rare characters must end up deepest.' },
      { mistake: 'Making some code a prefix of another.', fix: 'Characters only at leaves guarantees prefix-freeness.' },
      { mistake: 'Expecting one unique correct code table.', fix: 'Ties and left/right choices change the codes, not the total number of bits.' },
    ],
  },
  visual: {
    fields: [textField('text', 'Text to encode', { maxLength: 32 }, 'Up to 32 characters')],
    defaults: { text: 'abracadabra' },
    presets: [
      { label: '"abracadabra"', input: { text: 'abracadabra' } },
      { label: 'Very uneven: "aaaaaaab"', input: { text: 'aaaaaaab' } },
      { label: 'Equal frequencies: "abcd"', input: { text: 'abcd' } },
      { label: 'A sentence with spaces', input: { text: 'this is an example' } },
      { label: 'One character only', input: { text: 'zzzz' } },
    ],
    random: () => ({ text: Array.from({ length: 14 }, () => 'aaabbcde'[Math.floor(Math.random() * 8)]).join('') }),
    trace: ({ text }) => traceHuffman(text),
    View: BstView,
    legend: [{ mark: 'active', label: 'New merged node' }, { mark: 'compare', label: 'The two lightest trees' }],
  },
  code: {
    pseudo: `count the frequency of every character; one leaf each   //@count
while the queue holds more than one tree do
  a ← pop lightest; b ← pop lightest
  push node(a.weight + b.weight, left = a, right = b)   //@merge
codes ← paths from the root (left 0, right 1)          //@done`,
    python: `import heapq
from collections import Counter


def huffman(text):
    freq = Counter(text)                                  #@count
    heap = [(f, i, ch) for i, (ch, f) in enumerate(sorted(freq.items()))]
    heapq.heapify(heap)
    if len(heap) == 1:
        return {heap[0][2]: "0"}
    nxt = len(heap)
    while len(heap) > 1:
        fa, _, a = heapq.heappop(heap)
        fb, _, b = heapq.heappop(heap)
        heapq.heappush(heap, (fa + fb, nxt, (a, b)))      #@merge
        nxt += 1
    codes = {}

    def walk(node, code):
        if isinstance(node, str):
            codes[node] = code
        else:
            walk(node[0], code + "0")
            walk(node[1], code + "1")
    walk(heap[0][2], "")
    return codes                                          #@done


codes = huffman("abracadabra")
print(sum(len(codes[c]) for c in "abracadabra"))`,
    cpp: `#include <iostream>
#include <map>
#include <queue>
#include <string>
#include <vector>
using namespace std;

struct Node { int weight, id; char ch; Node* left; Node* right; };
struct Lighter { bool operator()(Node* a, Node* b) const { return a->weight != b->weight ? a->weight > b->weight : a->id > b->id; } };

void walk(Node* n, const string& code, map<char, string>& codes) {
    if (!n->left) { codes[n->ch] = code.empty() ? "0" : code; return; }
    walk(n->left, code + "0", codes);
    walk(n->right, code + "1", codes);
}

int main() {
    string text = "abracadabra";
    map<char, int> freq;
    for (char c : text) freq[c]++;                                       //@count
    priority_queue<Node*, vector<Node*>, Lighter> pq;
    int id = 0;
    for (auto [c, f] : freq) pq.push(new Node{f, id++, c, nullptr, nullptr});
    while (pq.size() > 1) {
        Node* a = pq.top(); pq.pop();
        Node* b = pq.top(); pq.pop();
        pq.push(new Node{a->weight + b->weight, id++, 0, a, b});         //@merge
    }
    map<char, string> codes;
    walk(pq.top(), "", codes);                                           //@done
    int bits = 0;
    for (char c : text) bits += codes[c].size();
    cout << bits << endl;
}`,
    java: `import java.util.*;

public class Huffman {
    record Node(int weight, int id, char ch, Node left, Node right) {}

    static void walk(Node n, String code, Map<Character, String> codes) {
        if (n.left() == null) { codes.put(n.ch(), code.isEmpty() ? "0" : code); return; }
        walk(n.left(), code + "0", codes);
        walk(n.right(), code + "1", codes);
    }

    public static void main(String[] args) {
        String text = "abracadabra";
        TreeMap<Character, Integer> freq = new TreeMap<>();
        for (char c : text.toCharArray()) freq.merge(c, 1, Integer::sum);   //@count
        PriorityQueue<Node> pq = new PriorityQueue<>(Comparator.comparingInt(Node::weight).thenComparingInt(Node::id));
        int id = 0;
        for (var e : freq.entrySet()) pq.add(new Node(e.getValue(), id++, e.getKey(), null, null));
        while (pq.size() > 1) {
            Node a = pq.poll(), b = pq.poll();
            pq.add(new Node(a.weight() + b.weight(), id++, '\\0', a, b));     //@merge
        }
        Map<Character, String> codes = new TreeMap<>();
        walk(pq.poll(), "", codes);                                          //@done
        int bits = 0;
        for (char c : text.toCharArray()) bits += codes.get(c).length();
        System.out.println(bits);
    }
}`,
  },
  lineNotes: {
    count: 'Frequencies decide everything: rare characters will end up deep in the tree.',
    merge: 'Joining the two lightest trees adds their weight once to the total cost — the smallest possible increase.',
    done: 'Each character’s code is its path from the root.',
  },
  predict: { misconceptions: huffMisconceptions },
  practice: (rng) => [
    { id: 'huf-mcq-1', type: 'mcq', prompt: 'What does "prefix-free" mean for a code?', options: ['All codes have the same length', 'No code is the beginning of another code', 'Codes never start with 0', 'Codes are sorted'], answer: 1, explanation: 'Then a bit stream can be split into codes unambiguously, with no separators.', hint: 'Think about decoding 0101… without commas.' },
    { id: 'huf-mcq-2', type: 'mcq', prompt: 'Which two trees does Huffman merge at each step?', options: ['The two heaviest', 'The two lightest', 'The lightest and the heaviest', 'The two most recently created'], answer: 1, explanation: 'Merging the two lightest keeps rare symbols deep and frequent ones shallow.', hint: 'Who should get the longest codes?' },
    { id: 'huf-mcq-3', type: 'mcq', prompt: 'How many bits does the Huffman code of "abracadabra" use?', options: ['11', '23', '33', '88'], answer: 1, explanation: 'a appears 5 times (1 bit), b and r twice, c and d once: 5·1 + 2·3 + 2·3 + 1·3 + 1·3 = 23 (ties may move bits between characters, the total stays 23).', hint: 'Run the preset; ASCII would need 88.', check: () => traceHuffman('abracadabra').at(-1).vars.bits === 23 },
    traceState({
      id: 'huf-trace-1', trace: (i) => traceHuffman(i.text), input: { text: 'aaaabbc' }, rng,
      randomInput: (r) => ({ text: Array.from({ length: randInt(r, 6, 12) }, () => 'aaabbcd'[randInt(r, 0, 6)]).join('') }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.bits],
      prompt: (i) => `How many bits does Huffman coding need for the text "${i.text}"?`,
      explanation: (i) => `${traceHuffman(i.text).at(-1).vars.bits} bits (the sum of the weights of all merged nodes).`,
      hint: 'Add up the weight of every merged node.',
    }),
    predictNext({
      id: 'huf-next-1', trace: (i) => traceHuffman(i.text), input: { text: 'this is an example' }, rng,
      randomInput: (r) => ({ text: Array.from({ length: 16 }, () => 'aaabbccdeef'[randInt(r, 0, 10)]).join('') }),
      inputLabel: (i) => `text "${i.text}"`,
      stateLabel: (cur) => `Queue (lightest first): ${cur.state.lists[0].items.join(', ')}.`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k >= 2 && steps[k + 1]?.line === 'merge' && s.state.lists[0].items.length >= 3 ? k : -1)).filter((k) => k >= 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: huffMisconceptions,
    }),
    { id: 'huf-err-1', type: 'find-error', prompt: 'This Huffman builder gives frequent characters long codes. Which line is wrong?', code: `heap = [(-f, ch) for ch, f in freq.items()]
heapq.heapify(heap)
while len(heap) > 1:
    fa, a = heapq.heappop(heap)
    fb, b = heapq.heappop(heap)
    heapq.heappush(heap, (fa + fb, (a, b)))`, options: ['heap = [(-f, ch) for ch, f in freq.items()]', 'heapq.heapify(heap)', 'fa, a = heapq.heappop(heap)', 'heapq.heappush(heap, (fa + fb, (a, b)))'], answer: 0, explanation: 'Negating the frequencies makes it a max-heap: the heaviest are merged first and end up deepest. Use (f, ch).', hint: 'Which trees come out of the heap first?' },
  ],
};

export default [fractionalKnapsack, huffman];
