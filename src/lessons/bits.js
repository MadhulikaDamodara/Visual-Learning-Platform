import { toBits, traceBitOp, traceBitwise, traceShift, traceSubsets, traceXorFold } from '../algorithms/bits';
import BitsView from '../engine/views/BitsView';
import { intField, listField, selectField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const bin = (v, w = 8) => `${toBits(v, w).join('')}₂`;
const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};

// ── AND / OR / NOT and single-bit operations ────────────────────────────────
const SYM = { and: 'AND', or: 'OR', xor: 'XOR' };
function bitwiseMisconceptions({ next, input }) {
  if (next.line !== 'column') return [];
  const { k, x, y, z } = next.vars;
  const sym = SYM[input.op];
  const wrong = [x | y, x & y, x ^ y].filter((w) => w !== z);
  return [...new Set(wrong)].map((w) => `Bit ${k}: ${x} ${sym} ${y} = ${w}.`);   // mixes up the operators
}
const OPS = [
  { value: 'and', label: 'a AND b' }, { value: 'or', label: 'a OR b' }, { value: 'xor', label: 'a XOR b' },
  { value: 'get', label: 'get bit k of a' }, { value: 'set', label: 'set bit k of a' }, { value: 'clear', label: 'clear bit k of a' }, { value: 'toggle', label: 'toggle bit k of a' },
];
const traceAnd = ({ a, b, k, op }) => (['and', 'or', 'xor'].includes(op) ? traceBitwise(a, b, op) : traceBitOp(a, k, op));

export const bitwiseAnd = {
  topicId: 'bit-manipulation',
  subtopicId: 'and',
  title: 'Bitwise AND, OR, NOT and Single-Bit Operations',
  summary: 'Combine numbers bit by bit, and use one-bit masks to test, set, clear and toggle individual bits.',
  content: {
    introduction: `Computers store integers in **binary**: 13 = 00001101₂ means 8 + 4 + 1. **Bitwise operators** work on each bit position independently:

- **AND (&)**: 1 only if both bits are 1 — keeps the bits that are set in both;
- **OR (|)**: 1 if at least one bit is 1 — combines bits;
- **XOR (^)**: 1 if the bits differ (see the XOR lesson);
- **NOT (~)**: flips every bit.

With a **mask** that has a single 1 at position k, **mask = 1 << k**, four everyday operations become one instruction each:

- **get**: (n & mask) ≠ 0 tells whether bit k is set;
- **set**: n | mask turns bit k on;
- **clear**: n & ~mask turns bit k off;
- **toggle**: n ^ mask flips bit k.

All of them leave every other bit unchanged and run in **O(1)**.`,
    motivation: 'Flags, permissions, feature switches, network masks, graphics and compression all pack many yes/no values into one integer. Bit operations read and change them in a single CPU instruction.',
    realWorld: ['Unix file permissions (rwx bits)', 'IP subnet masks (address & mask = network)', 'Feature flags and option sets packed in one integer', 'Graphics: colour channels, alpha masks', 'Hardware registers in embedded systems'],
    concepts: ['Binary representation and bit positions (bit 0 = least significant)', 'Truth tables of AND, OR, XOR, NOT', 'Masks: 1 << k', 'get / set / clear / toggle', 'AND to keep, OR to add, AND-NOT to remove', 'Operator precedence pitfalls'],
    howItWorks: ['Write both numbers in binary, aligned by bit position.', 'Apply the operator to each column separately: no carries, unlike addition.', 'For one bit, build mask = 1 << k and apply |, & ~ or ^ with it.'],
    complexity: {
      rows: [
        { label: 'One bitwise operation', value: 'O(1)', note: 'A single machine instruction for a whole word (32 or 64 bits).' },
        { label: 'get / set / clear / toggle', value: 'O(1)', note: 'One shift plus one operation.' },
        { label: 'Space', value: 'O(1)', note: 'Up to 64 flags in one integer.' },
      ],
      properties: ['Column by column — no carries', 'Fixed word size', 'Very fast'],
    },
    advantages: ['Extremely fast', 'Compact storage of many flags', 'Precise control of individual bits'],
    limitations: ['Hard to read without comments', 'Limited by the word size', 'Signed numbers and shifts behave differently between languages'],
    mistakes: [
      { mistake: 'Writing n & 1 << k == 0 without parentheses.', fix: '== binds tighter than & in C, C++ and Java: write (n & (1 << k)) == 0.' },
      { mistake: 'Clearing a bit with n & mask.', fix: 'That keeps ONLY bit k. Clear with n & ~mask.' },
      { mistake: 'Confusing & with && (or | with ||).', fix: '&& and || are logical (true/false) operators; & and | work on bits.' },
    ],
  },
  visual: {
    fields: [selectField('op', 'Operation', OPS), intField('a', 'a (0–255)', { min: 0, max: 255 }), intField('b', 'b (0–255, for AND / OR / XOR)', { min: 0, max: 255 }), intField('k', 'k (bit position 0–7)', { min: 0, max: 7 })],
    defaults: { op: 'and', a: 108, b: 57, k: 3 },
    presets: [
      { label: '108 AND 57', input: { op: 'and', a: 108, b: 57, k: 3 } },
      { label: '108 OR 57', input: { op: 'or', a: 108, b: 57, k: 3 } },
      { label: 'Keep the low 4 bits: 173 AND 15', input: { op: 'and', a: 173, b: 15, k: 0 } },
      { label: 'Set bit 4 of 9', input: { op: 'set', a: 9, b: 0, k: 4 } },
      { label: 'Clear bit 2 of 13', input: { op: 'clear', a: 13, b: 0, k: 2 } },
      { label: 'Get bit 5 of 100', input: { op: 'get', a: 100, b: 0, k: 5 } },
    ],
    random: () => ({ op: ['and', 'or', 'set', 'clear', 'toggle'][Math.floor(Math.random() * 5)], a: Math.floor(Math.random() * 256), b: Math.floor(Math.random() * 256), k: Math.floor(Math.random() * 8) }),
    trace: traceAnd,
    View: BitsView,
    legend: [{ mark: 'compare', label: 'Input bits being combined' }, { mark: 'active', label: 'Result bit / mask bit' }, { mark: 'found', label: 'Changed bit' }],
  },
  code: {
    pseudo: `write a and b in binary                               //@init
for each bit position k do r[k] ← a[k] OP b[k]         //@column
return r                                              //@done
mask ← 1 << k                                         //@mask
get:    (n & mask) ≠ 0                                //@get
set:    n | mask                                      //@set
clear:  n & ~mask                                     //@clear
toggle: n ^ mask                                      //@toggle`,
    python: `a, b = 108, 57                                         #@init
both, either = a & b, a | b                           #@column
print(both, either)                                   #@done


def bit_ops(n, k):
    mask = 1 << k                                     #@mask
    is_set = (n & mask) != 0                          #@get
    on = n | mask                                     #@set
    off = n & ~mask                                   #@clear
    flipped = n ^ mask                                #@toggle
    return is_set, on, off, flipped


print(bit_ops(13, 2))`,
    cpp: `#include <iostream>
using namespace std;

int main() {
    int a = 108, b = 57;                                              //@init
    int both = a & b, either = a | b;                                 //@column
    cout << both << " " << either << " | ";                           //@done
    int n = 13, k = 2;
    int mask = 1 << k;                                                //@mask
    bool isSet = (n & mask) != 0;                                     //@get
    int on = n | mask;                                                //@set
    int off = n & ~mask;                                              //@clear
    int flipped = n ^ mask;                                           //@toggle
    cout << boolalpha << isSet << " " << on << " " << off << " " << flipped << endl;
}`,
    java: `public class BitOps {
    public static void main(String[] args) {
        int a = 108, b = 57;                                              //@init
        int both = a & b, either = a | b;                                 //@column
        System.out.print(both + " " + either + " | ");                    //@done
        int n = 13, k = 2;
        int mask = 1 << k;                                                //@mask
        boolean isSet = (n & mask) != 0;                                  //@get
        int on = n | mask;                                                //@set
        int off = n & ~mask;                                              //@clear
        int flipped = n ^ mask;                                           //@toggle
        System.out.println(isSet + " " + on + " " + off + " " + flipped);
    }
}`,
  },
  lineNotes: {
    init: 'Line the numbers up by bit position.',
    column: 'Each column is computed on its own — there are no carries.',
    done: 'The resulting bit pattern, read as a number.',
    mask: 'A mask with a single 1 picks out bit k.',
    get: 'AND with the mask leaves only bit k: non-zero means it was set.',
    set: 'OR with the mask turns bit k on and leaves the others.',
    clear: 'AND with the inverted mask turns bit k off and leaves the others.',
    toggle: 'XOR with the mask flips bit k.',
  },
  predict: { misconceptions: bitwiseMisconceptions },
  practice: (rng) => [
    { id: 'band-mcq-1', type: 'mcq', prompt: 'What is 12 & 10 (1100₂ & 1010₂)?', options: ['8', '14', '6', '2'], answer: 0, explanation: 'Only bit 3 is set in both: 1000₂ = 8.', hint: 'AND keeps the bits set in both.', check: () => traceBitwise(12, 10, 'and').at(-1).vars.result === 8 },
    { id: 'band-mcq-2', type: 'mcq', prompt: 'How do you clear bit k of n?', options: ['n & (1 << k)', 'n | (1 << k)', 'n & ~(1 << k)', 'n ^ ~(1 << k)'], answer: 2, explanation: '~(1 << k) has every bit set except k; AND keeps all other bits and clears k.', hint: 'Which mask has a 0 only at position k?' },
    { id: 'band-mcq-3', type: 'mcq', prompt: 'What does n & 1 tell you?', options: ['Whether n is odd', 'Whether n is a power of two', 'The highest bit of n', 'Whether n is negative'], answer: 0, explanation: 'Bit 0 is 1 exactly for odd numbers.', hint: 'What is bit 0 worth?' },
    traceState({
      id: 'band-trace-1', trace: (i) => traceBitwise(i.a, i.b, i.op), input: { a: 108, b: 57, op: 'or' }, rng,
      randomInput: (r) => ({ a: randInt(r, 0, 255), b: randInt(r, 0, 255), op: ['and', 'or'][randInt(r, 0, 1)] }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.result],
      prompt: (i) => `Compute ${i.a} ${SYM[i.op]} ${i.b} (${bin(i.a)} and ${bin(i.b)}). Type the result in decimal.`,
      explanation: (i) => `${bin(traceBitwise(i.a, i.b, i.op).at(-1).vars.result)} = ${traceBitwise(i.a, i.b, i.op).at(-1).vars.result}.`,
      hint: 'Combine the bits column by column, then add up the powers of two.',
    }),
    predictNext({
      id: 'band-next-1', trace: (i) => traceBitwise(i.a, i.b, i.op), input: { a: 108, b: 57, op: 'and' }, rng,
      randomInput: (r) => ({ a: randInt(r, 0, 255), b: randInt(r, 0, 255), op: ['and', 'or'][randInt(r, 0, 1)] }),
      inputLabel: (i) => `${i.a} = ${bin(i.a)}, ${i.b} = ${bin(i.b)}, operation ${SYM[i.op]}`,
      pickIndex: after(['column']),
      misconceptions: bitwiseMisconceptions,
    }),
    { id: 'band-err-1', type: 'find-error', prompt: 'This check says bit 2 of 4 is not set, in C, C++ and Java. Which line is wrong?', code: `int n = 4, k = 2;
if (n & 1 << k == 0)
    System.out.println("not set");
else
    System.out.println("set");`, options: ['int n = 4, k = 2;', 'if (n & 1 << k == 0)', 'System.out.println("not set");', 'System.out.println("set");'], answer: 1, explanation: '== binds tighter than &, so it computes n & ((1 << k) == 0). Write (n & (1 << k)) == 0. (In Java this line does not even compile.)', hint: 'Check operator precedence.' },
  ],
};

// ── XOR ─────────────────────────────────────────────────────────────────────
function xorMisconceptions({ next }) {
  if (next.line !== 'xor') return [];
  const { before, v, acc } = next.vars;
  return [...new Set([before | v, before & v, (before + v) & 255])].filter((w) => w !== acc).map((w) => `acc = ${before} ^ ${v} = ${w}.`);
}

export const xorLesson = {
  topicId: 'bit-manipulation',
  subtopicId: 'xor',
  title: 'XOR and Its Tricks: Finding the Single Number',
  summary: 'x ^ x = 0 and x ^ 0 = x: XOR everything together and equal pairs cancel, leaving the element without a partner — in O(n) time and O(1) space.',
  content: {
    introduction: `**XOR (exclusive or, ^)** gives 1 where two bits **differ** and 0 where they are equal. Its algebra makes it uniquely useful:

- **x ^ 0 = x** (0 is the identity);
- **x ^ x = 0** (every value is its own inverse);
- it is **commutative** and **associative**, so the order does not matter.

Consequence: XOR-ing a list where every value appears **twice except one** leaves exactly the lonely value, because all the pairs cancel — no sorting, no hash set, **O(1) extra space**.

The same algebra explains other classics: swapping two variables without a temporary (a ^= b; b ^= a; a ^= b), finding a **missing number** in 0…n (XOR the list with 0…n), simple checksums and parity bits, and XOR "encryption" with a key.`,
    motivation: 'XOR tricks are a favourite interview topic because they replace extra memory with algebra. Understanding x ^ x = 0 also explains parity checks, RAID-5 recovery and one-time pads.',
    realWorld: ['Parity bits and checksums', 'RAID-5: the parity disk is the XOR of the data disks, so any one lost disk can be rebuilt', 'Stream ciphers and one-time pads (data ^ key ^ key = data)', 'Graphics: XOR drawing to draw and erase', 'Gray codes'],
    concepts: ['XOR truth table', 'Identity and self-inverse', 'Commutative and associative', 'Cancelling pairs', 'O(1) extra space', 'Missing number and swap tricks'],
    howItWorks: ['Start with acc = 0.', 'XOR each element into acc.', 'Every value seen an even number of times cancels; the result is the XOR of the values seen an odd number of times — here, the single number.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n)', note: 'One XOR per element.' },
        { label: 'Extra space', value: 'O(1)', note: 'Just the accumulator (a hash set would need O(n)).' },
        { label: 'Hash-set alternative', value: 'O(n) time, O(n) space', note: 'Add on first sight, remove on second: what remains is the answer.' },
      ],
      properties: ['Order-independent', 'One pass', 'Only works when all other values pair up'],
    },
    advantages: ['Constant memory', 'Branch-free and very fast', 'Elegant algebraic reasoning'],
    limitations: ['Only finds values with an odd count; two lonely values XOR into a mix that needs a second step', 'Values appearing three times need a different bit-counting trick', 'XOR "encryption" with a reused key is insecure'],
    mistakes: [
      { mistake: 'Starting the accumulator at the first element and XOR-ing it again.', fix: 'Start at 0 (or start at a[0] and loop from index 1).' },
      { mistake: 'Using OR or + instead of XOR.', fix: 'Only XOR cancels: x | x = x, x + x = 2x.' },
      { mistake: 'Swapping a variable with itself by XOR (a ^= a).', fix: 'That zeroes it; the XOR swap needs two different storage locations.' },
    ],
  },
  visual: {
    fields: [listField('array', 'Array (all but one value appear twice)', { minLength: 1, maxLength: 9, min: 0, max: 255 })],
    defaults: { array: [4, 1, 2, 1, 2] },
    presets: [
      { label: 'Single number in [4, 1, 2, 1, 2]', input: { array: [4, 1, 2, 1, 2] } },
      { label: 'Pairs far apart', input: { array: [7, 3, 5, 9, 5, 3, 7] } },
      { label: 'Missing number: [0, 1, 3, 4] together with 0…4 leaves 2', input: { array: [0, 1, 3, 4, 0, 1, 2, 3, 4] } },
      { label: 'Only one element', input: { array: [42] } },
    ],
    random: () => { const p = Array.from({ length: 3 }, () => Math.floor(Math.random() * 64)); const s = Math.floor(Math.random() * 64); return { array: [...p, s, ...p].sort(() => Math.random() - 0.5) }; },
    trace: ({ array }) => traceXorFold(array),
    View: BitsView,
    legend: [{ mark: 'active', label: 'Bits flipped by this element' }],
  },
  code: {
    pseudo: `acc ← 0                                               //@init
for each x in array do acc ← acc ^ x                  //@xor
return acc                                            //@done`,
    python: `from functools import reduce


def single_number(nums):
    acc = 0                                           #@init
    for x in nums:
        acc ^= x                                      #@xor
    return acc                                        #@done


print(single_number([4, 1, 2, 1, 2]), reduce(lambda a, b: a ^ b, [7, 3, 5, 9, 5, 3, 7]))`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

int singleNumber(const vector<int>& nums) {
    int acc = 0;                                                      //@init
    for (int x : nums) acc ^= x;                                      //@xor
    return acc;                                                       //@done
}

int main() {
    cout << singleNumber({4, 1, 2, 1, 2}) << " " << singleNumber({7, 3, 5, 9, 5, 3, 7}) << endl;
}`,
    java: `public class SingleNumber {
    static int singleNumber(int[] nums) {
        int acc = 0;                                                      //@init
        for (int x : nums) acc ^= x;                                      //@xor
        return acc;                                                       //@done
    }

    public static void main(String[] args) {
        System.out.println(singleNumber(new int[] {4, 1, 2, 1, 2}) + " " + singleNumber(new int[] {7, 3, 5, 9, 5, 3, 7}));
    }
}`,
  },
  lineNotes: {
    init: '0 is the identity for XOR.',
    xor: 'XOR the element in; a second copy of the same value will cancel it again.',
    done: 'Everything paired has cancelled; the lonely value is left.',
  },
  predict: { misconceptions: xorMisconceptions },
  practice: (rng) => [
    { id: 'xor-mcq-1', type: 'mcq', prompt: 'What is 6 ^ 3 (110₂ ^ 011₂)?', options: ['5', '7', '2', '9'], answer: 0, explanation: '110 ^ 011 = 101 = 5.', hint: '1 where the bits differ.', check: () => traceBitwise(6, 3, 'xor').at(-1).vars.result === 5 },
    { id: 'xor-mcq-2', type: 'mcq', prompt: 'Why does XOR-ing all elements find the single number?', options: ['XOR sorts the values', 'x ^ x = 0 and x ^ 0 = x, and order does not matter, so pairs cancel', 'XOR finds the maximum', 'It only works if the array is sorted'], answer: 1, explanation: 'Commutativity lets every pair meet and cancel; the lonely value remains.', hint: 'What is x ^ x?' },
    { id: 'xor-mcq-3', type: 'mcq', prompt: 'How much extra memory does the XOR method use, compared with a hash set?', options: ['O(1) vs O(n)', 'O(n) vs O(1)', 'Both O(n)', 'Both O(1)'], answer: 0, explanation: 'One accumulator instead of remembering seen values.', hint: 'What does the loop store?' },
    traceState({
      id: 'xor-trace-1', trace: (i) => traceXorFold(i.array), input: { array: [7, 3, 5, 9, 5, 3, 7] }, rng,
      randomInput: (r) => { const p = Array.from({ length: 3 }, () => randInt(r, 1, 30)); const s = randInt(r, 1, 30); return { array: [p[0], p[1], s, p[2], p[1], p[0], p[2]] }; },
      pick: (s) => s.at(-1), select: (s) => [s.vars.result],
      prompt: (i) => `What is the XOR of all elements of [${i.array.join(', ')}]?`,
      explanation: (i) => `${traceXorFold(i.array).at(-1).vars.result}: the pairs cancel.`,
      hint: 'Pairs cancel — which value has no partner?',
    }),
    predictNext({
      id: 'xor-next-1', trace: (i) => traceXorFold(i.array), input: { array: [4, 1, 2, 1, 2] }, rng,
      randomInput: (r) => ({ array: Array.from({ length: 5 }, () => randInt(r, 1, 15)) }),
      inputLabel: (i) => `array [${i.array.join(', ')}]`,
      pickIndex: after(['xor']),
      misconceptions: xorMisconceptions,
    }),
    { id: 'xor-err-1', type: 'find-error', prompt: 'This "single number" function returns the wrong value for [4, 1, 2, 1, 2]. Which line is wrong?', code: `def single_number(nums):
    acc = 0
    for x in nums:
        acc |= x
    return acc`, options: ['acc = 0', 'for x in nums:', 'acc |= x', 'return acc'], answer: 2, explanation: 'OR never cancels: x | x = x. Use acc ^= x.', hint: 'Which operator makes pairs cancel?' },
  ],
};

// ── Shifts ──────────────────────────────────────────────────────────────────
function shiftMisconceptions({ next, input }) {
  if (next.line !== 'shift') return [];
  const out = [];
  const { s, before, value: v, lost } = next.vars;
  if (input.dir === 'left') {
    if (lost) out.push(`Shift ${s}: every bit moves one place left; a 0 enters at bit 0. ${before} → ${before * 2} = ${before} × 2.`); // forgets the fixed width
    if (!lost) {
      out.push(`Shift ${s}: every bit moves one place left; a 0 enters at bit 0. ${before} → ${(before * 2 + 1) & 255} = ${before} × 2.`); // thinks a 1 enters
      if (before * 4 < 256) out.push(`Shift ${s}: every bit moves one place left; a 0 enters at bit 0. ${before} → ${before * 4} = ${before} × 2.`); // moves two places
    }
  } else {
    const wrongWay = (before & 255) * 2 & 255;
    out.push(next.message.replace(`→ ${v}`, `→ ${input.dir === 'arithmetic' && wrongWay >= 128 ? wrongWay - 256 : wrongWay}`)); // shifts left instead of right
    if (before % 2 !== 0) out.push(next.message.replace(`→ ${v}`, `→ ${input.dir === 'arithmetic' ? Math.trunc(before / 2) : v + 1}`)); // rounds toward zero / up
    if (input.dir === 'arithmetic' && before < 0) {
      out.push(`Shift ${s}: every bit moves one place right; the sign bit (0) is copied into bit 7 and bit 0 (${lost}) is dropped. ${before} → ${(before & 255) >> 1} = ⌊${before} / 2⌋.`); // fills with 0 (logical shift)
    }
  }
  return [...new Set(out)].filter((m) => m !== next.message);
}

export const shifts = {
  topicId: 'bit-manipulation',
  subtopicId: 'left-shift',
  title: 'Bit Shifts: << and >> (Logical and Arithmetic)',
  summary: 'Moving bits left multiplies by powers of two (until they fall off); moving them right divides, rounding down — and negative numbers need the sign bit copied in.',
  content: {
    introduction: `A **left shift** n << k moves every bit k places left and fills the right with zeros. Each place doubles the value, so **n << k = n · 2ᵏ** — as long as no 1 falls off the top of the fixed-width word (**overflow**).

A **right shift** moves bits right and drops the lowest ones, so it divides by 2ᵏ and **rounds down**: n >> k = ⌊n / 2ᵏ⌋. There are two kinds:

- **logical** right shift fills the top with **0** — right for unsigned values (Java >>>);
- **arithmetic** right shift copies the **sign bit** — right for signed (two’s complement) values, so −20 >> 1 = −10 (Java >>, and in practice C/C++ on signed integers).

In **two’s complement** an 8-bit pattern with the top bit set represents a negative number: 11101100₂ = −20.`,
    motivation: 'Shifts are the fastest way to multiply or divide by powers of two, to build masks (1 << k), and to pack or unpack fields inside an integer (colour channels, protocol headers, hash functions).',
    realWorld: ['Building masks (1 << k) and extracting fields ((x >> 8) & 255)', 'Packing RGB colours and network protocol headers', 'Fast multiplication/division by powers of two', 'Hash functions and random number generators', 'Binary indexed trees (i & −i) and other bit tricks'],
    concepts: ['n << k = n · 2ᵏ (with overflow)', 'n >> k = ⌊n / 2ᵏ⌋', 'Logical vs arithmetic right shift', "Two's complement", 'Fixed word size', 'Language differences (>>> in Java)'],
    howItWorks: ['Left: every bit moves up one position per step; a 0 enters at bit 0; the top bit is lost.', 'Logical right: every bit moves down; a 0 enters at the top; bit 0 is lost.', 'Arithmetic right: the same, but the old sign bit is copied into the top.'],
    complexity: {
      rows: [
        { label: 'Shift by k', value: 'O(1)', note: 'One instruction, whatever k is (up to the word size).' },
        { label: 'Space', value: 'O(1)', note: 'In place.' },
        { label: 'vs multiplication/division', value: 'same result for powers of two', note: 'Except rounding: arithmetic >> rounds down, integer division in C/Java rounds toward 0.' },
      ],
      properties: ['Multiply/divide by powers of two', 'Rounds toward −∞ for arithmetic right shifts', 'Fixed width: bits fall off'],
    },
    advantages: ['As fast as an addition', 'Essential for masks and bit fields', 'Divides by powers of two without a division unit'],
    limitations: ['Overflow loses bits silently', 'Right-shifting negative numbers differs between logical and arithmetic shifts', 'Shifting by ≥ the word size is undefined in C/C++'],
    mistakes: [
      { mistake: 'Expecting −7 >> 1 to be −3 (like integer division in C/Java).', fix: 'An arithmetic shift rounds DOWN: −7 >> 1 = −4, while −7 / 2 = −3 in C and Java.' },
      { mistake: 'Using a logical shift (>>>) on a negative number and expecting a negative result.', fix: 'Zeros enter at the top, giving a large positive number.' },
      { mistake: 'Ignoring overflow in n << k.', fix: 'Bits shifted past the word size are lost; use a wider type if needed.' },
    ],
  },
  visual: {
    fields: [selectField('dir', 'Shift', [{ value: 'left', label: 'left <<' }, { value: 'logical', label: 'logical right (>>>)' }, { value: 'arithmetic', label: 'arithmetic right (>>), signed' }]), intField('n', 'Value (8 bits: 0–255, or −128–127 for the signed shift)', { min: -128, max: 255 }), intField('k', 'Shift by k', { min: 0, max: 7 })],
    defaults: { dir: 'left', n: 13, k: 3 },
    presets: [
      { label: '13 << 3 = 104 (× 8)', input: { dir: 'left', n: 13, k: 3 } },
      { label: 'Overflow: 200 << 1', input: { dir: 'left', n: 200, k: 1 } },
      { label: '205 >>> 2 (logical)', input: { dir: 'logical', n: 205, k: 2 } },
      { label: '−20 >> 2 (arithmetic)', input: { dir: 'arithmetic', n: -20, k: 2 } },
      { label: '−7 >> 1 rounds down to −4', input: { dir: 'arithmetic', n: -7, k: 1 } },
      { label: '−77 >> 3 (three halvings, each rounding down)', input: { dir: 'arithmetic', n: -77, k: 3 } },
    ],
    random: () => ({ dir: 'left', n: Math.floor(Math.random() * 64), k: Math.floor(Math.random() * 4) }),
    validate: ({ dir, n }) => (dir !== 'arithmetic' && n < 0 ? 'Use 0–255 for unsigned shifts (or choose the arithmetic shift for negative numbers).' : dir === 'arithmetic' && n > 127 ? 'Signed 8-bit values go from −128 to 127.' : null),
    trace: ({ dir, n, k }) => traceShift(n, k, dir),
    View: BitsView,
    legend: [{ mark: 'active', label: 'Bit filled in by the shift' }],
  },
  code: {
    pseudo: `v ← n (fixed width w bits)                            //@init
repeat k times: v ← v shifted one place               //@shift
  (left: 0 enters at bit 0; logical right: 0 enters at the top;
   arithmetic right: the sign bit is copied into the top)
return v                                              //@done`,
    python: `def shifts(n, k):
    # Python ints have no fixed width: mask to 8 bits to see overflow
    left = (n << k) & 0xFF                            #@init
    right = n >> k                                    #@shift
    return left, right                                #@done


print(shifts(13, 3)[0], shifts(200, 1)[0], -20 >> 2, -7 >> 1, (205 & 0xFF) >> 2)`,
    cpp: `#include <cstdint>
#include <iostream>
using namespace std;

int main() {
    uint8_t a = 13, b = 200;                                          //@init
    uint8_t left1 = a << 3, left2 = b << 1;   // bits past 8 are lost   //@shift
    int8_t neg = -20;
    cout << (int)left1 << " " << (int)left2 << " " << (neg >> 2) << " " << (-7 >> 1) << " " << (205u >> 2) << endl;   //@done
}`,
    java: `public class Shifts {
    public static void main(String[] args) {
        int a = 13, b = 200;                                              //@init
        int left1 = (a << 3) & 0xFF, left2 = (b << 1) & 0xFF;             //@shift
        System.out.println(left1 + " " + left2 + " " + (-20 >> 2) + " " + (-7 >> 1) + " " + (205 >>> 2));   //@done
    }
}`,
  },
  lineNotes: {
    init: 'The value lives in a fixed number of bits.',
    shift: 'All bits move one place; one bit enters, one bit is lost.',
    done: 'After k single shifts: multiplied or divided by 2ᵏ (rounding down, unless bits overflowed).',
  },
  predict: { misconceptions: shiftMisconceptions },
  practice: (rng) => [
    { id: 'shf-mcq-1', type: 'mcq', prompt: 'What is 13 << 3?', options: ['16', '39', '104', '1300'], answer: 2, explanation: '13 · 2³ = 104.', hint: 'Each left shift doubles.', check: () => traceShift(13, 3, 'left').at(-1).vars.value === 104 },
    { id: 'shf-mcq-2', type: 'mcq', prompt: 'With 8-bit signed numbers, what is −7 >> 1 (arithmetic)?', options: ['−3', '−4', '124', '3'], answer: 1, explanation: 'Arithmetic shifts round down: ⌊−3.5⌋ = −4.', hint: 'Toward −∞, not toward 0.', check: () => traceShift(-7, 1, 'arithmetic').at(-1).vars.value === -4 },
    { id: 'shf-mcq-3', type: 'mcq', prompt: 'Which shift should be used to divide an UNSIGNED value by 4?', options: ['n << 2', 'Logical right shift by 2', 'Arithmetic right shift by 4', 'n ^ 4'], answer: 1, explanation: 'Unsigned values need zeros entering at the top: logical >> 2 = ⌊n / 4⌋.', hint: '4 = 2².' },
    traceState({
      id: 'shf-trace-1', trace: (i) => traceShift(i.n, i.k, 'logical'), input: { n: 205, k: 2 }, rng,
      randomInput: (r) => ({ n: randInt(r, 0, 255), k: randInt(r, 1, 4) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.value],
      prompt: (i) => `${i.n} = ${bin(i.n)}. What is ${i.n} >>> ${i.k} (logical right shift)?`,
      explanation: (i) => `⌊${i.n} / ${2 ** i.k}⌋ = ${traceShift(i.n, i.k, 'logical').at(-1).vars.value}.`,
      hint: 'Divide by 2ᵏ and round down.',
    }),
    predictNext({
      id: 'shf-next-1', trace: (i) => traceShift(i.n, i.k, i.dir), input: { dir: 'arithmetic', n: -20, k: 3 }, rng,
      randomInput: (r) => ({ dir: 'arithmetic', n: randInt(r, -128, -1), k: 3 }),
      inputLabel: (i) => `${i.n} (8-bit two's complement ${bin(i.n & 255)}), arithmetic right shift by ${i.k}`,
      pickIndex: after(['shift']),
      misconceptions: shiftMisconceptions,
    }),
    { id: 'shf-err-1', type: 'find-error', prompt: 'This Java code should halve a negative number but prints a huge positive value. Which line is wrong?', code: `int n = -20;
int half = n >>> 1;
System.out.println(half);`, options: ['int n = -20;', 'int half = n >>> 1;', 'System.out.println(half);', 'Nothing — it prints −10'], answer: 1, explanation: '>>> is the logical shift: a 0 enters the sign bit. Use n >> 1 for signed values.', hint: 'Which Java shift copies the sign bit?' },
  ],
};

// ── Bitmask subsets ─────────────────────────────────────────────────────────
function maskMisconceptions({ next, input }) {
  if (next.line !== 'check' && next.line !== 'hit') return [];
  const { mask } = next.vars;
  const n = input.values.length;
  const rev = Array.from({ length: n }, (_, i) => (mask >> (n - 1 - i)) & 1).reduce((s, b, i) => s | (b << i), 0);
  if (rev === mask) return [];
  const chosen = input.values.filter((_, i) => rev & (1 << i));
  const sum = chosen.reduce((s, v) => s + v, 0);
  return [`mask ${mask} = ${toBits(mask, n).join('')}₂ → {${chosen.join(', ')}}, sum ${sum}${sum === input.target ? ` = ${input.target}: a solution!` : ''}.`];   // reads the bits from the wrong end
}

export const bitmask = {
  topicId: 'bit-manipulation',
  subtopicId: 'bitmask',
  title: 'Bitmasks: Representing and Enumerating Subsets',
  summary: 'Use the bits of an integer as a set: bit i means "element i is included". Counting from 0 to 2ⁿ − 1 visits every subset exactly once.',
  content: {
    introduction: `An integer with n bits can represent any **subset** of n elements: bit i is 1 when element i is in the subset. With n = 3, mask 101₂ = 5 means {element 0, element 2}.

Set operations become bit operations:

- union **A | B**, intersection **A & B**, difference **A & ~B**;
- membership **(A >> i) & 1**, add **A | (1 << i)**, remove **A & ~(1 << i)**;
- size = number of 1 bits (**popcount**; Kernighan’s trick n & (n − 1) removes the lowest 1).

Counting **mask = 0, 1, …, 2ⁿ − 1** visits **every subset exactly once**, which gives a very short brute force for small n: here, finding all subsets whose sum equals a target. It is also the foundation of bitmask DP (see *Bitmask DP: the Travelling Salesman*).`,
    motivation: 'Whenever n is small (up to about 20), trying every subset is feasible, and bitmasks make the code tiny and fast. They also store sets compactly in DP states, permissions and feature flags.',
    realWorld: ['Trying every combination of a few options (brute-force search)', 'Bitmask DP states (TSP, assignment problems)', 'Permission and feature sets', 'Board games: bitboards in chess engines', 'Subset-sum and knapsack for small n'],
    concepts: ['Subset ↔ integer', 'Bit i ↔ element i', 'Union, intersection, difference with |, &, & ~', '2ⁿ subsets', 'Enumeration by counting', 'popcount and Kernighan’s trick'],
    howItWorks: ['For every mask from 0 to 2ⁿ − 1:', 'element i is in the subset exactly when (mask >> i) & 1 = 1;', 'compute the subset’s sum (or any property) and keep the masks that qualify.'],
    complexity: {
      rows: [
        { label: 'Enumerate all subsets', value: 'O(2ⁿ · n)', note: '2ⁿ masks, n bits each.' },
        { label: 'One set operation', value: 'O(1)', note: 'For n ≤ word size.' },
        { label: 'Space', value: 'O(1) per subset', note: 'One integer.' },
      ],
      properties: ['Exhaustive (finds every solution)', 'Exponential — small n only'],
    },
    advantages: ['Short, loop-only code (no recursion)', 'Set operations in one instruction', 'Masks are natural DP states'],
    limitations: ['2ⁿ grows quickly: n = 30 is already a billion subsets', 'Limited to the word size (64 elements) without bitsets'],
    mistakes: [
      { mistake: 'Looping mask from 1 to 2ⁿ and missing the empty set (or going one too far).', fix: 'for mask in range(1 << n) visits exactly 0 … 2ⁿ − 1.' },
      { mistake: 'Reading bit i from the wrong end.', fix: 'Bit 0 is the least significant (rightmost) bit and corresponds to element 0.' },
      { mistake: 'Writing 1 << n − 1 meaning (1 << n) − 1.', fix: 'Subtraction binds tighter than the shift: use parentheses.' },
    ],
  },
  visual: {
    fields: [listField('values', 'Values (up to 5)', { minLength: 1, maxLength: 5, min: 1, max: 50 }), intField('target', 'Target sum', { min: 0, max: 250 })],
    defaults: { values: [3, 5, 6, 7], target: 11 },
    presets: [
      { label: 'Subsets of [3, 5, 6, 7] summing to 11', input: { values: [3, 5, 6, 7], target: 11 } },
      { label: 'Several solutions: [1, 2, 3, 4, 5], target 7', input: { values: [1, 2, 3, 4, 5], target: 7 } },
      { label: 'No solution', input: { values: [2, 4, 6], target: 5 } },
      { label: 'The empty set sums to 0', input: { values: [4, 9], target: 0 } },
    ],
    random: () => ({ values: Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 9)), target: 5 + Math.floor(Math.random() * 15) }),
    trace: ({ values, target }) => traceSubsets(values, target),
    View: BitsView,
    legend: [{ mark: 'active', label: 'Element in this subset' }, { mark: 'found', label: 'Part of a solution' }],
  },
  code: {
    pseudo: `n ← number of values                                  //@init
for mask ← 0 to 2ⁿ − 1 do
  subset ← { values[i] : bit i of mask is 1 }
  if sum(subset) = target then record it               //@hit
  else move on                                        //@check
return the recorded subsets                           //@done`,
    python: `def subsets_with_sum(values, target):
    n = len(values)                                   #@init
    found = []
    for mask in range(1 << n):
        subset = [values[i] for i in range(n) if (mask >> i) & 1]
        if sum(subset) == target:
            found.append(subset)                      #@hit
        else:
            pass                                      #@check
    return found                                      #@done


print(subsets_with_sum([3, 5, 6, 7], 11))`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> values = {3, 5, 6, 7};
    int target = 11, n = values.size();                               //@init
    for (int mask = 0; mask < (1 << n); mask++) {
        int sum = 0;
        for (int i = 0; i < n; i++) if ((mask >> i) & 1) sum += values[i];
        if (sum == target) {                                          //@hit
            for (int i = 0; i < n; i++) if ((mask >> i) & 1) cout << values[i] << " ";
            cout << "| ";
        } else { /* not a solution */ }                               //@check
    }
    cout << endl;                                                     //@done
}`,
    java: `import java.util.*;

public class SubsetsWithSum {
    public static void main(String[] args) {
        int[] values = {3, 5, 6, 7};
        int target = 11, n = values.length;                               //@init
        List<List<Integer>> found = new ArrayList<>();
        for (int mask = 0; mask < (1 << n); mask++) {
            List<Integer> subset = new ArrayList<>();
            int sum = 0;
            for (int i = 0; i < n; i++) if (((mask >> i) & 1) == 1) { subset.add(values[i]); sum += values[i]; }
            if (sum == target) found.add(subset);                         //@hit
            else { /* not a solution */ }                                 //@check
        }
        System.out.println(found);                                        //@done
    }
}`,
  },
  lineNotes: {
    init: 'n elements give 2ⁿ masks.',
    hit: 'This mask’s subset has the target sum.',
    check: 'Not a solution; the next mask is the next subset.',
    done: 'Every subset was visited exactly once.',
  },
  predict: { misconceptions: maskMisconceptions },
  practice: (rng) => [
    { id: 'bm-mcq-1', type: 'mcq', prompt: 'With values [a, b, c, d] (indices 0–3), which subset is mask 10 = 1010₂?', options: ['{a, c}', '{b, d}', '{a, b}', '{c, d}'], answer: 1, explanation: 'Bits 1 and 3 are set: elements 1 (b) and 3 (d).', hint: 'Bit 0 is the rightmost bit.' },
    { id: 'bm-mcq-2', type: 'mcq', prompt: 'How many subsets does a set of 6 elements have?', options: ['6', '12', '36', '64'], answer: 3, explanation: '2⁶ = 64, including the empty set and the whole set.', hint: 'Each element is either in or out.' },
    { id: 'bm-mcq-3', type: 'mcq', prompt: 'How many subsets of [1, 2, 3, 4, 5] sum to 7?', options: ['1', '2', '3', '4'], answer: 2, explanation: '{2, 5}, {3, 4} and {1, 2, 4}.', hint: 'Run the second preset.', check: () => traceSubsets([1, 2, 3, 4, 5], 7).at(-1).vars.count === 3 },
    traceState({
      id: 'bm-trace-1', trace: (i) => traceSubsets(i.values, i.target), input: { values: [2, 3, 5, 8], target: 10 }, rng,
      randomInput: (r) => { const values = Array.from({ length: 4 }, () => randInt(r, 1, 9)); const pick = randInt(r, 1, 15); return { values, target: values.reduce((t, v, i) => t + (pick & (1 << i) ? v : 0), 0) }; },
      pick: (s) => s.at(-1), select: (s) => s.vars.hits,
      prompt: (i) => `Values [${i.values.join(', ')}] (indices 0–${i.values.length - 1}). Type, in increasing order, every mask whose subset sums to ${i.target} (bit i = element i).`,
      explanation: (i) => `Masks: ${traceSubsets(i.values, i.target).at(-1).vars.hits.join(', ') || 'none'}.`,
      hint: 'Find the subsets, then add up 2ⁱ for every chosen index i.',
    }),
    predictNext({
      id: 'bm-next-1', trace: (i) => traceSubsets(i.values, i.target), input: { values: [3, 5, 6, 7], target: 11 }, rng,
      randomInput: (r) => ({ values: Array.from({ length: 4 }, () => randInt(r, 1, 9)), target: randInt(r, 5, 15) }),
      inputLabel: (i) => `values [${i.values.join(', ')}], target ${i.target}`,
      pickIndex: after(['check', 'hit'], 3),
      misconceptions: maskMisconceptions,
    }),
    { id: 'bm-err-1', type: 'find-error', prompt: 'This enumeration never tries the subset containing all n values. Which line is wrong?', code: `for mask in range((1 << n) - 1):
    subset = [values[i] for i in range(n) if (mask >> i) & 1]
    if sum(subset) == target:
        found.append(subset)`, options: ['for mask in range((1 << n) - 1):', 'subset = [values[i] for i in range(n) if (mask >> i) & 1]', 'if sum(subset) == target:', 'found.append(subset)'], answer: 0, explanation: 'range((1 << n) - 1) stops at 2ⁿ − 2; the full set is mask 2ⁿ − 1. Use range(1 << n).', hint: 'Which mask is the full set?' },
  ],
};

export default [bitwiseAnd, xorLesson, shifts, bitmask];
