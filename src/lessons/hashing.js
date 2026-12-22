import { DELETED, hashOf, traceChaining, traceProbing } from '../algorithms/hashing';
import { HashTableView } from '../engine/views/StructureViews';
import { intField, opsField } from '../engine/fields';
import { pickOne, predictNext, randInt, shuffled, traceState } from '../practice/generators';

const HASH_OPS = { insert: 1, search: 1, delete: 1 };
const opsLabel = (ops) => ops.map((o) => `${o.op} ${o.arg}`).join(', ');
const fields = (label) => [
  intField('m', label, { min: 1, max: 11 }, '1–11'),
  opsField('ops', 'Operations', HASH_OPS, { maxOps: 12, min: 0, max: 99 }, 'insert x, search x, delete x — keys 0–99'),
];
const beforeLines = (lines) => (steps, rng) => {
  const idx = steps.map((s, k) => (k > 0 && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0);
  return idx.length ? pickOne(rng, idx) : -1;
};

/** Random keys with deliberate collisions: several keys share a residue mod m. */
function collidingKeys(rng, m, count) {
  const base = randInt(rng, 0, m - 1);
  const keys = new Set();
  while (keys.size < count) keys.add(rng() < 0.6 ? base + m * randInt(rng, 0, 9) : randInt(rng, 0, 60));
  return shuffled(rng, [...keys]);
}

// ── Practice helpers: chaining ──────────────────────────────────────────────
function chainingMisconceptions({ cur, next }) {
  const { buckets, m } = cur.state;
  const k = next.vars.k;
  const b = hashOf(k, m);
  const out = [];
  const compare = (bb, i, x) => `Bucket ${bb}, position ${i}: ${x} ${x === k ? `= ${k} — found it.` : `≠ ${k}, follow the chain.`}`;
  if (next.line === 'hash') {
    const [op] = next.vars.op.split(' ');
    out.push(`${op} ${k}: h(${k}) = ${k} mod ${m} = ${Math.floor(k / m) % m} → bucket ${Math.floor(k / m) % m}.`); // divides instead of taking the remainder
    out.push(`${op} ${k}: h(${k}) = ${k} mod ${m} = ${(b + 1) % m} → bucket ${(b + 1) % m}.`);
  } else if (next.line === 'compare') {
    const { i } = next.vars;
    const x = buckets[b][i];
    const other = buckets.findIndex((c, bb) => bb !== b && c.length);
    if (other >= 0) out.push(compare(other, 0, buckets[other][0])); // searches the wrong bucket
    if (buckets[b][i + 1] !== undefined) out.push(compare(b, i + 1, buckets[b][i + 1])); // skips an element
    out.push(`Bucket ${b}, position ${i}: ${x} ${x === k ? `≠ ${k}, follow the chain.` : `= ${k} — found it.`}`); // misreads the comparison (least plausible, so last)
  } else if (next.line === 'insert') {
    out.push(`${k} is not in bucket ${b}: append it to the chain → [${k}]. Load factor α = n/m = ${cur.state.size + 1}/${m} ≈ ${((cur.state.size + 1) / m).toFixed(2)}.`); // overwrites the chain
    out.push(`${k} is already in bucket ${b} — keys are unique, so nothing changes.`);
    out.push(`${k} is not in bucket ${(b + 1) % m}: append it to the chain → [${[...buckets[(b + 1) % m], k].join(', ')}]. Load factor α = n/m = ${cur.state.size + 1}/${m} ≈ ${((cur.state.size + 1) / m).toFixed(2)}.`); // uses the next bucket (probing thinking)
  } else if (next.line === 'found' || next.line === 'not-found') {
    const chain = buckets[b];
    const at = chain.indexOf(k);
    out.push(at >= 0 ? `End of bucket ${b}'s chain — ${k} is not in the table.` : `Found ${k} in bucket ${b} after 1 comparison.`);
    out.push(`Found ${k} in bucket ${b} after ${chain.length + 1} comparisons.`);
    out.push(`End of bucket ${(b + 1) % m}'s chain — ${k} is not in the table.`);
  }
  return out;
}

// ── Practice helpers: linear probing ────────────────────────────────────────
function probingMisconceptions({ cur, next }) {
  const { slots, m } = cur.state;
  const k = next.vars.k;
  const home = hashOf(k, m);
  const out = [];
  const show = (v) => (v === null ? 'empty' : v === DELETED ? 'a tombstone (deleted)' : v);
  const probe = (s, v) => {
    if (v === k) return `Slot ${s} holds ${k} — found it.`;
    if (v === null) return `Slot ${s} is empty — ${k} cannot be further along this probe path.`;
    return `Slot ${s} is ${show(v)} — ${v === DELETED ? 'keep probing (a deleted key may have been in the way)' : 'occupied by another key'}; try (${s} + 1) mod ${m} = ${(s + 1) % m}.`;
  };
  if (next.line === 'probe') {
    const s = next.vars.slot;
    const v = slots[s];
    out.push(v === null || v === DELETED ? `Slot ${s} holds ${k} — found it.` : `Slot ${s} is empty — ${k} cannot be further along this probe path.`); // misjudges the slot
    out.push(probe((s + 2) % m, slots[(s + 2) % m])); // skips a slot
    if (v === DELETED) out.push(`Slot ${s} is empty — ${k} cannot be further along this probe path.`); // treats a tombstone as empty
    if (s !== home) out.push(probe(home, slots[home]));
  } else if (next.line === 'insert') {
    out.push(`Put ${k} in slot ${home}. Load factor α = n/m = ${cur.state.size + 1}/${m} ≈ ${((cur.state.size + 1) / m).toFixed(2)}.`); // overwrites the home slot
    out.push(`Put ${k} in slot ${(next.vars.slot ?? home) + 1 >= m ? 0 : (next.vars.slot ?? home) + 1}. Load factor α = n/m = ${cur.state.size + 1}/${m} ≈ ${((cur.state.size + 1) / m).toFixed(2)}.`);
    out.push(`${k} is already in slot ${home} — keys are unique, so nothing changes.`);
  } else {
    out.push(next.line === 'found' ? `${k} is not in the table.` : `Found ${k} in slot ${home}.`);
    out.push(`Found ${k} in slot ${(home + 1) % m}.`);
  }
  return out;
}

const randomHashOps = (rng, m, count = 6) => {
  const keys = collidingKeys(rng, m, count);
  const ops = keys.slice(0, count - 2).map((k) => ({ op: 'insert', arg: k }));
  ops.push({ op: 'search', arg: pickOne(rng, keys.slice(0, count - 2)) });
  ops.push({ op: rng() < 0.5 ? 'search' : 'insert', arg: keys[count - 1] });
  return ops;
};

// ═════════════════════════════════════════════════════════════════════════════
export const hashTables = {
  topicId: 'hashing',
  subtopicId: 'hash-tables',
  title: 'Hash Tables (Separate Chaining)',
  summary: 'Turn a key into an array index with a hash function; keys that collide share a bucket list.',
  content: {
    introduction: `A **hash table** stores keys so that insert, search and delete take **O(1) time on average**. A **hash function** h(k) maps each key to one of **m buckets**; here h(k) = k mod m.

Two different keys can land in the same bucket — a **collision**. With **separate chaining** every bucket holds a small list (a *chain*), and colliding keys simply share it.

The average chain length is the **load factor α = n/m** (n keys, m buckets). Keep α small (resize when it grows) and every operation looks at only a few keys.`,
    motivation: 'Dictionaries, sets, caches, database indexes and compilers\' symbol tables are hash tables. Knowing how they work explains why lookups are "instant", why a bad hash function makes them slow, and why order is not preserved.',
    realWorld: ['Python dict / set, Java HashMap / HashSet, C++ unordered_map', 'Caches (look up a URL or a query result)', 'Counting word or character frequencies', 'Symbol tables in compilers', 'Database hash indexes and hash joins'],
    concepts: ['Hash function h(k) = k mod m', 'Bucket = array slot holding a chain', 'Collision: h(k₁) = h(k₂) for k₁ ≠ k₂', 'Load factor α = n/m', 'Average O(1 + α), worst case O(n)', 'Resizing (rehashing) keeps α bounded'],
    howItWorks: [
      'Compute the bucket b = h(k) = k mod m.',
      'Search: walk the chain in bucket b, comparing each key with k.',
      'Insert: search first; if k is not there, append it to bucket b\'s chain.',
      'Delete: search for k in bucket b and unlink it from the chain.',
      'When α gets too large, allocate a bigger table and re-insert every key (rehashing).',
    ],
    complexity: {
      rows: [
        { label: 'Search / insert / delete (average)', value: 'O(1 + α)', note: 'Hash in O(1), then scan a chain of expected length α.' },
        { label: 'Worst case', value: 'O(n)', note: 'Every key lands in one bucket (bad hash function or adversarial keys).' },
        { label: 'Rehash', value: 'O(n)', note: 'Occasional; amortised O(1) per insert when the size doubles.' },
        { label: 'Space', value: 'O(n + m)', note: 'm buckets plus one node per key.' },
      ],
      properties: ['Unordered', 'Average O(1) operations', 'Keys must be hashable'],
    },
    advantages: ['Average O(1) insert, search and delete', 'Chaining degrades gracefully: α can exceed 1', 'Deletion is simple (just unlink from the chain)'],
    limitations: ['No ordering: you cannot list keys in sorted order or find "the next larger key" efficiently', 'Worst case O(n) with a poor hash function', 'Extra memory for the chain nodes and pointers'],
    mistakes: [
      { mistake: 'Using a hash function that ignores most of the key (e.g. only the last digit for many keys ending in 0).', fix: 'Choose m and h so keys spread evenly; with k mod m, avoid an m that shares a factor with common key patterns (prime m is a classic choice).' },
      { mistake: 'Overwriting the bucket when a collision happens.', fix: 'Collisions are normal: append to the chain, never replace it.' },
      { mistake: 'Believing hash tables are always O(1).', fix: 'O(1) is the average with a good hash and bounded α. The worst case is O(n).' },
      { mistake: 'Expecting keys to come out in insertion or sorted order.', fix: 'Iteration follows bucket order. Use a balanced BST (or sort) when order matters.' },
    ],
  },
  visual: {
    fields: fields('Buckets m'),
    defaults: { m: 7, ops: [{ op: 'insert', arg: 10 }, { op: 'insert', arg: 3 }, { op: 'insert', arg: 17 }, { op: 'insert', arg: 24 }, { op: 'insert', arg: 5 }, { op: 'search', arg: 24 }, { op: 'search', arg: 4 }, { op: 'delete', arg: 17 }] },
    presets: [
      { label: 'Three keys in bucket 3 (m = 7)', input: { m: 7, ops: [{ op: 'insert', arg: 10 }, { op: 'insert', arg: 3 }, { op: 'insert', arg: 17 }, { op: 'insert', arg: 24 }, { op: 'insert', arg: 5 }, { op: 'search', arg: 24 }, { op: 'search', arg: 4 }, { op: 'delete', arg: 17 }] } },
      { label: 'Bad table size: m = 10, keys ending in 0', input: { m: 10, ops: [10, 20, 30, 40, 50].map((k) => ({ op: 'insert', arg: k })).concat([{ op: 'search', arg: 50 }]) } },
      { label: 'Same keys, prime m = 7', input: { m: 7, ops: [10, 20, 30, 40, 50].map((k) => ({ op: 'insert', arg: k })).concat([{ op: 'search', arg: 50 }]) } },
      { label: 'Duplicate insert and missing delete', input: { m: 5, ops: [{ op: 'insert', arg: 8 }, { op: 'insert', arg: 8 }, { op: 'delete', arg: 13 }, { op: 'search', arg: 8 }] } },
    ],
    random: () => { const m = 5 + Math.floor(Math.random() * 3); return { m, ops: randomHashOps(Math.random, m, 7) }; },
    trace: ({ m, ops }) => traceChaining(m, ops),
    View: HashTableView,
    legend: [{ mark: 'compare', label: 'Compared' }, { mark: 'found', label: 'Found / inserted' }],
  },
  code: {
    pseudo: `function search(T, k)
  b ← k mod m                              //@hash
  for each key x in the chain T[b] do
    if x = k then                          //@compare
      return true                          //@found
  return false                             //@not-found

procedure insert(T, k)
  if search(T, k) then return              //@insert
  append k to the chain T[k mod m]         //@insert

procedure delete(T, k)
  if search(T, k) then remove k from T[k mod m]   //@delete`,
    python: `class ChainedHashTable:
    def __init__(self, m):
        self.m = m
        self.buckets = [[] for _ in range(m)]

    def _bucket(self, k):
        return self.buckets[k % self.m]          #@hash

    def search(self, k):
        for x in self._bucket(k):
            if x == k:                           #@compare
                return True                      #@found
        return False                             #@not-found

    def insert(self, k):
        if not self.search(k):                   #@insert
            self._bucket(k).append(k)            #@insert

    def delete(self, k):
        if self.search(k):
            self._bucket(k).remove(k)            #@delete


t = ChainedHashTable(7)
for k in [10, 3, 17, 24, 5]:
    t.insert(k)
print(t.buckets)
print(t.search(24), t.search(4))
t.delete(17)
print(t.buckets)`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

class ChainedHashTable {
    vector<vector<int>> buckets;
    int m;
    vector<int>& bucket(int k) { return buckets[k % m]; }   //@hash
public:
    explicit ChainedHashTable(int m) : buckets(m), m(m) {}
    bool search(int k) {
        for (int x : bucket(k))
            if (x == k)                                      //@compare
                return true;                                 //@found
        return false;                                        //@not-found
    }
    void insert(int k) {
        if (!search(k))                                      //@insert
            bucket(k).push_back(k);                          //@insert
    }
    void remove(int k) {
        vector<int>& b = bucket(k);
        for (size_t i = 0; i < b.size(); i++)
            if (b[i] == k) { b.erase(b.begin() + i); return; }   //@delete
    }
    void print() {
        for (int i = 0; i < m; i++) {
            cout << i << ":";
            for (int x : buckets[i]) cout << " " << x;
            cout << "\\n";
        }
    }
};

int main() {
    ChainedHashTable t(7);
    for (int k : {10, 3, 17, 24, 5}) t.insert(k);
    t.print();
    cout << t.search(24) << " " << t.search(4) << "\\n";
    t.remove(17);
    t.print();
    return 0;
}`,
    java: `import java.util.ArrayList;
import java.util.List;

public class ChainedHashTable {
    private final List<List<Integer>> buckets = new ArrayList<>();
    private final int m;

    ChainedHashTable(int m) {
        this.m = m;
        for (int i = 0; i < m; i++) buckets.add(new ArrayList<>());
    }

    private List<Integer> bucket(int k) { return buckets.get(k % m); }   //@hash

    boolean search(int k) {
        for (int x : bucket(k))
            if (x == k)                                                   //@compare
                return true;                                              //@found
        return false;                                                     //@not-found
    }

    void insert(int k) {
        if (!search(k))                                                   //@insert
            bucket(k).add(k);                                             //@insert
    }

    void delete(int k) {
        if (search(k)) bucket(k).remove(Integer.valueOf(k));              //@delete
    }

    public static void main(String[] args) {
        ChainedHashTable t = new ChainedHashTable(7);
        for (int k : new int[] {10, 3, 17, 24, 5}) t.insert(k);
        System.out.println(t.buckets);
        System.out.println(t.search(24) + " " + t.search(4));
        t.delete(17);
        System.out.println(t.buckets);
    }
}`,
  },
  lineNotes: {
    hash: 'Hash the key: k mod m picks one of the m buckets in O(1). Only that bucket is ever searched.',
    compare: 'Compare k with the next key in this bucket\'s chain. Only keys that collided with k are ever compared.',
    found: 'k is in the chain: stop and report success.',
    'not-found': 'The whole chain was checked without a match, so k is not stored anywhere in the table.',
    insert: 'Insert = search first (keys are unique), then append to the end of the bucket\'s chain. A collision just makes the chain longer.',
    delete: 'Unlink k from its bucket\'s chain. No other key moves.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: chainingMisconceptions },
  practice: (rng) => [
    { id: 'hash-mcq-1', type: 'mcq', prompt: 'With m = 10 buckets and h(k) = k mod 10, which keys collide with 23?', options: ['13 and 33', '24 and 22', '32', '230'], answer: 0, explanation: '13, 23 and 33 all leave remainder 3 when divided by 10, so they share bucket 3.', hint: 'Compute k mod 10 for each key.', check: (q) => q.options.every((o, i) => o.match(/\d+/g).map(Number).every((x) => hashOf(x, 10) === hashOf(23, 10)) === (i === q.answer)) },
    { id: 'hash-mcq-2', type: 'mcq', prompt: 'With n keys in m buckets and a good hash function, what is the AVERAGE cost of a search with chaining?', options: ['O(1 + α), where α = n/m', 'O(log n)', 'O(n)', 'O(m)'], answer: 0, explanation: 'Hashing is O(1); the expected chain length is the load factor α. Keeping α bounded keeps searches O(1).', hint: 'How long is the average chain?' },
    { id: 'hash-mcq-3', type: 'mcq', prompt: 'When does a chained hash table degrade to O(n) per search?', options: ['When all keys hash to the same bucket', 'When m is a prime number', 'When the table has fewer keys than buckets', 'Never — hash tables are always O(1)'], answer: 0, explanation: 'Then one chain holds all n keys and a search may have to scan all of them.', hint: 'Think about the longest possible chain.' },
    { id: 'hash-out-1', type: 'predict-output', prompt: 'm = 5 and h(k) = k mod 5. Insert 7, 12, 17 and 3. How many keys does the longest chain hold?', options: ['1', '2', '3', '4'], answer: 2, explanation: '7, 12 and 17 all leave remainder 2 → bucket 2 holds three keys; 3 goes to bucket 3.', hint: 'Compute the remainder of each key.', check: (q) => Math.max(...traceChaining(5, [7, 12, 17, 3].map((k) => ({ op: 'insert', arg: k }))).at(-1).state.buckets.map((c) => c.length)) === Number(q.options[q.answer]) },
    traceState({
      id: 'hash-trace-1', trace: (i) => traceChaining(i.m, i.keys.map((k) => ({ op: 'insert', arg: k }))), input: { m: 7, keys: [10, 3, 17, 24, 5, 31] }, rng,
      randomInput: (r) => ({ m: randInt(r, 5, 7), keys: collidingKeys(r, 7, 6) }),
      pick: (s) => (Math.max(...s.at(-1).state.buckets.map((c) => c.length)) >= 2 ? s.at(-1) : null),
      select: (s) => { const { buckets } = s.state; const b = buckets.findIndex((c) => c.length === Math.max(...buckets.map((x) => x.length))); return buckets[b]; },
      prompt: (i) => { const buckets = traceChaining(i.m, i.keys.map((k) => ({ op: 'insert', arg: k }))).at(-1).state.buckets; const b = buckets.findIndex((c) => c.length === Math.max(...buckets.map((x) => x.length))); return `m = ${i.m}, h(k) = k mod ${i.m}. Insert ${i.keys.join(', ')} in that order. Type the chain of bucket ${b}, from first to last.`; },
      explanation: (i) => i.keys.map((k) => `${k} → ${hashOf(k, i.m)}`).join(', ') + '. New keys are appended to the end of their chain.',
      hint: 'Compute k mod m for every key; keys with the same remainder form one chain, in insertion order.',
    }),
    predictNext({
      id: 'hash-next-1', trace: (i) => traceChaining(i.m, i.ops), input: { m: 7, ops: [{ op: 'insert', arg: 10 }, { op: 'insert', arg: 3 }, { op: 'insert', arg: 17 }, { op: 'search', arg: 17 }, { op: 'search', arg: 24 }] }, rng,
      randomInput: (r) => { const m = randInt(r, 5, 7); return { m, ops: randomHashOps(r, m) }; },
      inputLabel: (i) => `m = ${i.m}; ${opsLabel(i.ops)}`,
      stateLabel: (cur) => `Buckets after this step: ${cur.state.buckets.map((c, b) => `${b}: [${c.join(', ')}]`).join('; ')}.`,
      pickIndex: beforeLines(['hash', 'compare', 'insert', 'found', 'not-found']),
      misconceptions: chainingMisconceptions,
    }),
    { id: 'hash-err-1', type: 'find-error', prompt: 'After inserting 3 and then 10 into a table with m = 7, searching for 3 fails. Which line is wrong?', code: `def insert(self, k):
    b = k % self.m
    if k not in self.buckets[b]:
        self.buckets[b] = [k]`, options: ['b = k % self.m', 'if k not in self.buckets[b]:', 'self.buckets[b] = [k]', 'def insert(self, k):'], answer: 2, explanation: 'It REPLACES the chain, so the key that was already in the bucket (3, since 10 mod 7 = 3) is lost. Collisions must append: self.buckets[b].append(k).', hint: 'What happens to a bucket that already holds a key?' },
  ],
};

// ═════════════════════════════════════════════════════════════════════════════
export const collisionHandling = {
  topicId: 'hashing',
  subtopicId: 'collision-handling',
  title: 'Collision Handling (Linear Probing)',
  summary: 'Open addressing: on a collision, try the next slot — and use tombstones so deletion does not break searches.',
  content: {
    introduction: `In **open addressing** every key lives directly in the array — there are no chains. When the home slot h(k) is taken, the table **probes** other slots in a fixed order. With **linear probing** that order is h(k), h(k)+1, h(k)+2, … (wrapping around with mod m).

Search follows the same probe sequence and can stop at the first **empty** slot: if k had been inserted, it would have been placed there or earlier.

That is why deletion must leave a **tombstone** instead of emptying the slot — an empty slot would cut the probe path of keys stored after it.`,
    motivation: 'Open addressing keeps all keys in one contiguous array, which is very cache-friendly. Python\'s dict, Rust\'s HashMap and many high-performance tables use open addressing; understanding probing and tombstones explains their performance and their need to resize early.',
    realWorld: ['Python dict and set (open addressing with perturbed probing)', 'Rust / Google Swiss tables, Java IdentityHashMap', 'Embedded systems with no dynamic allocation', 'Caches and hardware lookup tables'],
    concepts: ['Open addressing: keys stored in the array itself', 'Probe sequence h(k), h(k)+1, … mod m', 'Search stops at an empty slot', 'Tombstones for deletion', 'Primary clustering', 'Load factor must stay below 1 (resize around 0.5–0.75)'],
    howItWorks: [
      'Insert k: start at h(k) = k mod m; while the slot holds another key, move to the next slot (mod m). Reuse the first tombstone on the path, or the empty slot that ends it.',
      'Search k: probe the same way; stop with success at k, or with failure at an empty slot (tombstones do not stop the search).',
      'Delete k: find it and replace it with a tombstone.',
      'If every slot is occupied the insert fails — real tables resize well before that.',
    ],
    complexity: {
      rows: [
        { label: 'Average (low α)', value: 'O(1)', note: 'About 1/(1 − α) probes for an unsuccessful search with uniform hashing; linear probing is somewhat worse because of clustering.' },
        { label: 'Worst case', value: 'O(n)', note: 'A long cluster or a nearly full table.' },
        { label: 'Space', value: 'O(m)', note: 'One array slot per position; no pointers.' },
      ],
      properties: ['Cache friendly', 'α must stay < 1', 'Needs tombstones for deletion'],
    },
    advantages: ['No pointers or extra allocation: excellent cache locality', 'Simple to implement with one array', 'Fast at low load factors'],
    limitations: ['Primary clustering: runs of occupied slots grow and slow everything down', 'Performance collapses as α approaches 1; the table must be resized', 'Tombstones accumulate after many deletions and need periodic cleanup (rehash)'],
    mistakes: [
      { mistake: 'Emptying the slot when deleting a key.', fix: 'Use a tombstone. Otherwise a key placed after it on the same probe path can no longer be found.' },
      { mistake: 'Stopping a search at a tombstone.', fix: 'Tombstones mean "keep going"; only an empty slot ends the search.' },
      { mistake: 'Forgetting to wrap around at the end of the array.', fix: 'The next slot is (i + 1) mod m.' },
      { mistake: 'Letting the table fill up.', fix: 'Resize (e.g. double m and re-insert) when α passes about 0.5–0.75.' },
    ],
  },
  visual: {
    fields: fields('Slots m'),
    defaults: { m: 7, ops: [{ op: 'insert', arg: 10 }, { op: 'insert', arg: 17 }, { op: 'insert', arg: 24 }, { op: 'insert', arg: 6 }, { op: 'delete', arg: 17 }, { op: 'search', arg: 24 }, { op: 'insert', arg: 31 }] },
    presets: [
      { label: 'Cluster, tombstone and reuse (m = 7)', input: { m: 7, ops: [{ op: 'insert', arg: 10 }, { op: 'insert', arg: 17 }, { op: 'insert', arg: 24 }, { op: 'insert', arg: 6 }, { op: 'delete', arg: 17 }, { op: 'search', arg: 24 }, { op: 'insert', arg: 31 }] } },
      { label: 'Wrap-around at the end', input: { m: 5, ops: [{ op: 'insert', arg: 4 }, { op: 'insert', arg: 9 }, { op: 'insert', arg: 14 }, { op: 'search', arg: 14 }] } },
      { label: 'Unsuccessful search stops at an empty slot', input: { m: 7, ops: [{ op: 'insert', arg: 1 }, { op: 'insert', arg: 8 }, { op: 'search', arg: 15 }] } },
      { label: 'Duplicate insert is ignored', input: { m: 7, ops: [{ op: 'insert', arg: 3 }, { op: 'insert', arg: 10 }, { op: 'insert', arg: 10 }, { op: 'delete', arg: 5 }] } },
      { label: 'Table full', input: { m: 3, ops: [{ op: 'insert', arg: 1 }, { op: 'insert', arg: 2 }, { op: 'insert', arg: 3 }, { op: 'insert', arg: 4 }] } },
    ],
    random: () => { const m = 7; return { m, ops: randomHashOps(Math.random, m, 7) }; },
    trace: ({ m, ops }) => traceProbing(m, ops),
    View: HashTableView,
    legend: [{ mark: 'active', label: 'Empty slot reached' }, { mark: 'compare', label: 'Occupied — probe on' }, { mark: 'found', label: 'Found / inserted' }, { mark: 'eliminated', label: 'Tombstone' }],
  },
  code: {
    pseudo: `function find(T, k)                          // slot holding k, or −1
  i ← k mod m                                     //@hash
  repeat m times
    if T[i] = k then return i                     //@probe
    if T[i] = EMPTY then return −1                //@probe
    i ← (i + 1) mod m       // tombstones: keep going   //@probe
  return −1

procedure search(T, k)
  if find(T, k) ≠ −1 then report "found"          //@found
  else report "not found"                         //@not-found

procedure insert(T, k)
  if find(T, k) ≠ −1 then return                  //@insert
  i ← first EMPTY or TOMBSTONE slot on k's probe path
  T[i] ← k                                        //@insert

procedure delete(T, k)
  i ← find(T, k)
  if i ≠ −1 then T[i] ← TOMBSTONE                 //@delete`,
    python: `EMPTY, DELETED = None, "DEL"


class LinearProbingTable:
    def __init__(self, m):
        self.m = m
        self.slots = [EMPTY] * m

    def find(self, k):
        i = k % self.m                           #@hash
        for _ in range(self.m):
            if self.slots[i] == k:               #@probe
                return i
            if self.slots[i] is EMPTY:           #@probe
                return -1
            i = (i + 1) % self.m                 #@probe
        return -1

    def search(self, k):
        if self.find(k) != -1:
            return True                          #@found
        return False                             #@not-found

    def insert(self, k):
        if self.find(k) != -1:                   #@insert
            return
        i = k % self.m
        for _ in range(self.m):
            if self.slots[i] is EMPTY or self.slots[i] == DELETED:
                self.slots[i] = k                #@insert
                return
            i = (i + 1) % self.m
        raise OverflowError("table full")

    def delete(self, k):
        i = self.find(k)
        if i != -1:
            self.slots[i] = DELETED              #@delete


t = LinearProbingTable(7)
for k in [10, 17, 24, 6]:
    t.insert(k)
t.delete(17)
print(t.slots, t.search(24))
t.insert(31)
print(t.slots)`,
    cpp: `#include <iostream>
#include <stdexcept>
#include <vector>
using namespace std;

const int EMPTY = -1, DELETED = -2;

class LinearProbingTable {
    vector<int> slots;
    int m;
public:
    explicit LinearProbingTable(int m) : slots(m, EMPTY), m(m) {}
    int find(int k) {
        int i = k % m;                                   //@hash
        for (int p = 0; p < m; p++) {
            if (slots[i] == k) return i;                 //@probe
            if (slots[i] == EMPTY) return -1;            //@probe
            i = (i + 1) % m;                             //@probe
        }
        return -1;
    }
    bool search(int k) {
        if (find(k) != -1) return true;                  //@found
        return false;                                    //@not-found
    }
    void insert(int k) {
        if (find(k) != -1) return;                       //@insert
        int i = k % m;
        for (int p = 0; p < m; p++) {
            if (slots[i] == EMPTY || slots[i] == DELETED) { slots[i] = k; return; }   //@insert
            i = (i + 1) % m;
        }
        throw overflow_error("table full");
    }
    void remove(int k) {
        int i = find(k);
        if (i != -1) slots[i] = DELETED;                 //@delete
    }
    void print() {
        for (int v : slots) cout << (v == EMPTY ? "." : v == DELETED ? "X" : to_string(v)) << " ";
        cout << "\\n";
    }
};

int main() {
    LinearProbingTable t(7);
    for (int k : {10, 17, 24, 6}) t.insert(k);
    t.remove(17);
    t.print();
    cout << t.search(24) << "\\n";
    t.insert(31);
    t.print();
    return 0;
}`,
    java: `import java.util.Arrays;

public class LinearProbingTable {
    static final int EMPTY = -1, DELETED = -2;
    private final int[] slots;
    private final int m;

    LinearProbingTable(int m) {
        this.m = m;
        slots = new int[m];
        Arrays.fill(slots, EMPTY);
    }

    int find(int k) {
        int i = k % m;                                   //@hash
        for (int p = 0; p < m; p++) {
            if (slots[i] == k) return i;                 //@probe
            if (slots[i] == EMPTY) return -1;            //@probe
            i = (i + 1) % m;                             //@probe
        }
        return -1;
    }

    boolean search(int k) {
        if (find(k) != -1) return true;                  //@found
        return false;                                    //@not-found
    }

    void insert(int k) {
        if (find(k) != -1) return;                       //@insert
        int i = k % m;
        for (int p = 0; p < m; p++) {
            if (slots[i] == EMPTY || slots[i] == DELETED) { slots[i] = k; return; }   //@insert
            i = (i + 1) % m;
        }
        throw new IllegalStateException("table full");
    }

    void delete(int k) {
        int i = find(k);
        if (i != -1) slots[i] = DELETED;                 //@delete
    }

    public static void main(String[] args) {
        LinearProbingTable t = new LinearProbingTable(7);
        for (int k : new int[] {10, 17, 24, 6}) t.insert(k);
        t.delete(17);
        System.out.println(Arrays.toString(t.slots) + " " + t.search(24));
        t.insert(31);
        System.out.println(Arrays.toString(t.slots));
    }
}`,
  },
  lineNotes: {
    hash: 'The home slot: k mod m. Probing starts here.',
    probe: 'Look at the current slot: k → found; empty → k is not in the table (it would have been placed here); another key or a tombstone → move to (i + 1) mod m.',
    found: 'find returned a slot, so k is in the table.',
    'not-found': 'find reached an empty slot (or checked every slot), so k is not in the table.',
    insert: 'Keys are unique, so search first. Then store k in the first tombstone or empty slot on its probe path.',
    delete: 'Replace k with a tombstone. An empty slot here would stop later searches too early.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: probingMisconceptions },
  practice: (rng) => [
    { id: 'probe-mcq-1', type: 'mcq', prompt: 'Why does deletion in linear probing leave a tombstone instead of emptying the slot?', options: ['An empty slot would stop searches for keys placed further along the same probe path', 'To save memory', 'Because the key might be inserted again', 'Tombstones make insertion faster'], answer: 0, explanation: 'Search stops at the first empty slot. If a key that was "in the way" is simply removed, keys stored after it on the probe path become unreachable.', hint: 'When does a search give up?' },
    { id: 'probe-mcq-2', type: 'mcq', prompt: 'What is "primary clustering" in linear probing?', options: ['Runs of occupied slots that grow, because any key hashing into a run extends it', 'Several keys with the same hash value', 'Keys stored in the first half of the table', 'Chains in a bucket'], answer: 0, explanation: 'A key that hashes anywhere into a run of occupied slots is placed at its end, making the run longer — long runs get longer faster.', hint: 'Where does a key go if its home slot is inside a run of occupied slots?' },
    { id: 'probe-mcq-3', type: 'mcq', prompt: 'With open addressing, what must the load factor α = n/m always satisfy?', options: ['α ≤ 1 (and in practice α is kept around 0.5–0.75)', 'α can be any value', 'α ≥ 1', 'α = 0.5 exactly'], answer: 0, explanation: 'Each slot holds at most one key, so n ≤ m. Performance gets bad well before the table is full, so implementations resize early.', hint: 'How many keys fit in m slots?' },
    { id: 'probe-out-1', type: 'predict-output', prompt: 'm = 7 and h(k) = k mod 7 with linear probing. Insert 10, 17, 24 into an empty table. In which slot does 24 end up?', options: ['3', '4', '5', '6'], answer: 2, explanation: 'All three have home slot 3. 10 takes slot 3, 17 probes to 4, 24 probes 3 → 4 → 5.', hint: 'Compute the home slot, then move right past occupied slots.', check: (q) => traceProbing(7, [10, 17, 24].map((k) => ({ op: 'insert', arg: k }))).at(-1).state.slots.indexOf(24) === Number(q.options[q.answer]) },
    traceState({
      id: 'probe-trace-1', trace: (i) => traceProbing(7, i.keys.map((k) => ({ op: 'insert', arg: k }))), input: { keys: [10, 17, 6, 24, 13] }, rng,
      randomInput: (r) => ({ keys: collidingKeys(r, 7, 5) }),
      pick: (s) => (s.some((x) => x.line === 'probe' && x.message.includes('occupied')) ? s.at(-1) : null),
      select: (s) => s.state.slots.map((v) => (v === null ? -1 : v)),
      prompt: (i) => `m = 7, h(k) = k mod 7, linear probing. Insert ${i.keys.join(', ')} into an empty table. Type all 7 slots from index 0 to 6, using -1 for an empty slot.`,
      explanation: (i) => traceProbing(7, i.keys.map((k) => ({ op: 'insert', arg: k }))).filter((s) => s.line === 'insert').map((s) => s.message.split('.')[0]).join('; ') + '.',
      hint: 'Each key starts at k mod 7 and moves right (wrapping from 6 to 0) until it finds an empty slot.',
    }),
    predictNext({
      id: 'probe-next-1', trace: (i) => traceProbing(i.m, i.ops), input: { m: 7, ops: [{ op: 'insert', arg: 10 }, { op: 'insert', arg: 17 }, { op: 'insert', arg: 24 }, { op: 'delete', arg: 17 }, { op: 'search', arg: 24 }] }, rng,
      randomInput: (r) => { const keys = collidingKeys(r, 7, 5); const ops = keys.slice(0, 4).map((k) => ({ op: 'insert', arg: k })); if (r() < 0.5) ops.push({ op: 'delete', arg: keys[1] }); ops.push({ op: 'search', arg: r() < 0.6 ? keys[pickOne(r, [0, 2, 3])] : keys[4] }); return { m: 7, ops }; },
      inputLabel: (i) => `m = ${i.m}; ${opsLabel(i.ops)}`,
      stateLabel: (cur) => `Slots after this step: [${cur.state.slots.map((v) => (v === null ? '·' : v === DELETED ? '✝' : v)).join(', ')}] (· empty, ✝ tombstone).`,
      pickIndex: beforeLines(['probe', 'insert', 'found', 'not-found']),
      misconceptions: probingMisconceptions,
    }),
    { id: 'probe-err-1', type: 'find-error', prompt: 'Insert 1, 8, 15 (m = 7), delete 8, then search 15: it reports "not found". Which line is wrong?', code: `def delete(self, k):
    i = self.find(k)
    if i != -1:
        self.slots[i] = None`, options: ['def delete(self, k):', 'i = self.find(k)', 'if i != -1:', 'self.slots[i] = None'], answer: 3, explanation: '8 sat between 1 and 15 on the same probe path (slots 1, 2, 3). Emptying slot 2 makes the search for 15 stop there. Store a tombstone instead.', hint: 'Where does the search for 15 start, and where does it stop?' },
  ],
};

export default [hashTables, collisionHandling];
