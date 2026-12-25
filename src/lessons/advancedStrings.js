import { traceManacher, traceSuffixArray, traceSuffixTree } from '../algorithms/advancedStrings';
import { DPView, StringView, TreeView } from '../engine/views/StructureViews';
import { textField } from '../engine/fields';
import { messageShape, pickOne, predictNext, randInt, traceState } from '../practice/generators';

const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const realWording = (steps, out, next) => { const shapes = new Set(steps.map((x) => messageShape(x.message))); return out.filter((m) => m !== next.message && shapes.has(messageShape(m))); };
const randStr = (r, alpha, n) => Array.from({ length: n }, () => alpha[randInt(r, 0, alpha.length - 1)]).join('');
const letters = (max) => textField('s', 'String', { maxLength: max, allowed: /^[a-z]+$/, allowedLabel: 'lowercase letters' }, `Up to ${max} lowercase letters`);

// ── Manacher ────────────────────────────────────────────────────────────────
function manMisconceptions({ next, steps }) {
  if (next.line !== 'mirror' && next.line !== 'expand') return [];
  const { i, P } = next.vars;
  const out = [next.message.replace(`→ P = ${P}.`, `→ P = ${P + 1}.`)];   // expands one step too far
  if (next.line === 'mirror') out.push(`i = ${i} is outside the rightmost palindrome: expand from 0 → P = ${P}.`);   // ignores the mirror information
  return realWording(steps, out, next);
}

export const manacher = {
  topicId: 'string-algorithms',
  subtopicId: 'manacher',
  title: 'Manacher’s Algorithm (Longest Palindromic Substring)',
  summary: 'Reuse the mirror image inside the rightmost palindrome found so far, so every centre starts with a known radius — all palindromes in O(n).',
  content: {
    introduction: `The **longest palindromic substring** of "babad" is "bab" (or "aba"). Expanding around every centre costs O(n²) in the worst case ("aaaa…").

**Manacher’s algorithm** first inserts a separator between characters ("aba" → "#a#b#a#") so every palindrome has an odd length and a single centre. **P[i]** is the radius of the longest palindrome centred at i; the length of the original palindrome equals P[i].

It keeps the palindrome that reaches furthest right, centred at **C** and ending at **R**. For a new centre i < R, its **mirror** 2C − i lies inside the same big palindrome, so the text around i is a reflection of the text around the mirror: **P[i] ≥ min(R − i, P[mirror])** for free. Only characters beyond R need comparing, and each successful comparison moves R to the right — so the total work is **O(n)**.`,
    motivation: 'Palindromes matter in DNA analysis, text processing and many interview problems. Manacher shows the same "reuse what you already know about the right edge" idea as the Z-algorithm.',
    realWorld: ['DNA: palindromic sequences (restriction sites)', 'Text processing and puzzles', 'Counting all palindromic substrings', 'Competitive programming', 'Data compression heuristics'],
    concepts: ['Palindromes, odd and even length', 'Separator transformation', 'Radius array P', 'Rightmost palindrome (C, R)', 'Mirror position 2C − i', 'Amortised O(n): R only moves right'],
    howItWorks: ['Transform s by putting # between characters (and sentinels at the ends).', 'For each i: start from min(R − i, P[2C − i]) if i < R, else 0.', 'Expand while the characters on both sides match.', 'If i + P[i] > R, update C = i and R = i + P[i]; the maximum P gives the answer.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n)', note: 'R only increases; at most ~4n comparisons (checked by the tests).' },
        { label: 'Space', value: 'O(n)', note: 'Transformed string and P.' },
        { label: 'Expand around every centre', value: 'O(n²)', note: 'Worst case on "aaaa…".' },
      ],
      properties: ['Finds all maximal palindromes at once', 'Odd and even lengths handled uniformly'],
    },
    advantages: ['Linear time', 'Gives every centre’s radius (count all palindromes)', 'Short code'],
    limitations: ['Index bookkeeping with the transformed string is error-prone', 'Palindromes only (not approximate matches)'],
    mistakes: [
      { mistake: 'Handling odd and even palindromes separately and forgetting one.', fix: 'The # transformation makes every palindrome odd-length.' },
      { mistake: 'Using P[mirror] without the min with R − i.', fix: 'Only the part inside the big palindrome is guaranteed to mirror.' },
      { mistake: 'Not moving C and R after a longer reach.', fix: 'Update them whenever i + P[i] > R, or the reuse stops working.' },
    ],
  },
  visual: {
    fields: [letters(14)],
    defaults: { s: 'abacabad' },
    presets: [
      { label: '"abacabad"', input: { s: 'abacabad' } },
      { label: 'Even palindrome: "cbbd"', input: { s: 'cbbd' } },
      { label: 'Worst case for naive expansion: "aaaaaa"', input: { s: 'aaaaaa' } },
      { label: '"forgeeksskeegfor"', input: { s: 'geeksskeeg' } },
    ],
    random: () => ({ s: randStr(Math.random, 'ab', 10) }),
    trace: ({ s }) => traceManacher(s),
    View: StringView,
    legend: [{ mark: 'found', label: 'Palindrome around the current centre' }],
  },
  code: {
    pseudo: `T ← "^#" + join(s, "#") + "#$"; C ← R ← 0              //@init
for i ← 1 to |T| − 2 do
  if i < R then P[i] ← min(R − i, P[2C − i])           //@mirror
  else P[i] ← 0                                        //@expand
  while T[i + P[i] + 1] = T[i − P[i] − 1] do P[i]++
  if i + P[i] > R then C ← i; R ← i + P[i]
return the substring for the largest P                //@done`,
    python: `def manacher(s):
    t = "^#" + "#".join(s) + "#$"                      #@init
    p, c, r = [0] * len(t), 0, 0
    for i in range(1, len(t) - 1):
        if i < r:
            p[i] = min(r - i, p[2 * c - i])            #@mirror
        else:
            p[i] = 0                                   #@expand
        while t[i + p[i] + 1] == t[i - p[i] - 1]:
            p[i] += 1
        if i + p[i] > r:
            c, r = i, i + p[i]
    best = max(range(len(t)), key=lambda i: p[i])
    start = (best - 1 - p[best]) // 2
    return s[start:start + p[best]]                    #@done


print(manacher("abacabad"), manacher("cbbd"))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <string>
#include <vector>
using namespace std;

string manacher(const string& s) {
    string t = "^#";
    for (char c : s) { t += c; t += '#'; }
    t += '$';                                                          //@init
    vector<int> p(t.size(), 0);
    int c = 0, r = 0;
    for (int i = 1; i + 1 < (int)t.size(); i++) {
        if (i < r) p[i] = min(r - i, p[2 * c - i]);                    //@mirror
        else p[i] = 0;                                                 //@expand
        while (t[i + p[i] + 1] == t[i - p[i] - 1]) p[i]++;
        if (i + p[i] > r) { c = i; r = i + p[i]; }
    }
    int best = max_element(p.begin(), p.end()) - p.begin();
    return s.substr((best - 1 - p[best]) / 2, p[best]);                //@done
}

int main() { cout << manacher("abacabad") << " " << manacher("cbbd") << endl; }`,
    java: `public class Manacher {
    static String manacher(String s) {
        StringBuilder sb = new StringBuilder("^#");
        for (char ch : s.toCharArray()) sb.append(ch).append('#');
        sb.append('$');
        String t = sb.toString();                                            //@init
        int[] p = new int[t.length()];
        int c = 0, r = 0;
        for (int i = 1; i + 1 < t.length(); i++) {
            if (i < r) p[i] = Math.min(r - i, p[2 * c - i]);                 //@mirror
            else p[i] = 0;                                                   //@expand
            while (t.charAt(i + p[i] + 1) == t.charAt(i - p[i] - 1)) p[i]++;
            if (i + p[i] > r) { c = i; r = i + p[i]; }
        }
        int best = 0;
        for (int i = 0; i < p.length; i++) if (p[i] > p[best]) best = i;
        return s.substring((best - 1 - p[best]) / 2, (best - 1 - p[best]) / 2 + p[best]);   //@done
    }

    public static void main(String[] args) { System.out.println(manacher("abacabad") + " " + manacher("cbbd")); }
}`,
  },
  lineNotes: {
    init: 'Separators make every palindrome odd-length; sentinels stop expansion at the ends.',
    mirror: 'Inside the rightmost palindrome, the mirror centre tells us a guaranteed radius.',
    expand: 'Nothing is known here: compare outwards from radius 0.',
    done: 'The largest radius gives the longest palindrome.',
  },
  predict: { misconceptions: manMisconceptions },
  practice: (rng) => [
    { id: 'man-mcq-1', type: 'mcq', prompt: 'Why insert # between the characters?', options: ['To make the string longer', 'So every palindrome has odd length and one centre', 'To mark the middle of the string', 'For the hash function'], answer: 1, explanation: 'Even palindromes like "bb" get a centre on the # between the b’s.', hint: 'Where is the centre of "bb"?' },
    { id: 'man-mcq-2', type: 'mcq', prompt: 'Longest palindromic substring of "abacabad"?', options: ['"aba"', '"abacaba"', '"bacab"', '"aca"'], answer: 1, explanation: '"abacaba" has length 7.', hint: 'Run the default example.', check: () => traceManacher('abacabad').at(-1).vars.longest === 'abacaba' },
    { id: 'man-mcq-3', type: 'mcq', prompt: 'Why is Manacher O(n)?', options: ['It only checks odd centres', 'Every successful comparison moves the right edge R forward, and R never moves back', 'It uses hashing', 'It sorts the palindromes'], answer: 1, explanation: 'Comparisons beyond R push R right; at most O(n) such pushes.', hint: 'What only ever increases?' },
    traceState({
      id: 'man-trace-1', trace: (i) => traceManacher(i.s), input: { s: 'abaxabaxabb' }, rng,
      randomInput: (r) => ({ s: randStr(r, 'abc', randInt(r, 7, 12)) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.length],
      prompt: (i) => `What is the length of the longest palindromic substring of "${i.s}"?`,
      explanation: (i) => { const v = traceManacher(i.s).at(-1).vars; return `${v.length}, e.g. "${v.longest}".`; },
      hint: 'Try every centre, including between two characters.',
    }),
    predictNext({
      id: 'man-next-1', trace: (i) => traceManacher(i.s), input: { s: 'abacabad' }, rng,
      randomInput: (r) => ({ s: randStr(r, 'ab', 10) }),
      inputLabel: (i) => `"${i.s}" (transformed "#${[...i.s].join('#')}#")`,
      pickIndex: after(['mirror', 'expand'], 2),
      misconceptions: manMisconceptions,
    }),
    { id: 'man-err-1', type: 'find-error', prompt: 'This Manacher returns palindromes that are not palindromes. Which line is wrong?', code: `if i < r:
    p[i] = p[2 * c - i]
while t[i + p[i] + 1] == t[i - p[i] - 1]:
    p[i] += 1`, options: ['if i < r:', 'p[i] = p[2 * c - i]  (no min with r − i)', 'while t[i + p[i] + 1] == t[i - p[i] - 1]:', 'p[i] += 1'], answer: 1, explanation: 'The mirror’s palindrome may extend beyond the big palindrome; only min(r − i, p[mirror]) is guaranteed.', hint: 'How far is the reflection guaranteed?' },
  ],
};

// ── Suffix array ────────────────────────────────────────────────────────────
function saMisconceptions({ next, steps }) {
  if (next.line !== 'double') return [];
  const out = [];
  if (next.message.endsWith('the order is final.')) out.push(next.message.replace(' All ranks are distinct — the order is final.', ''));
  else out.push(`${next.message} All ranks are distinct — the order is final.`);   // stops one round too early / too late
  return realWording(steps, out, next);
}

export const suffixArray = {
  topicId: 'string-algorithms',
  subtopicId: 'suffix-array',
  title: 'Suffix Array (Prefix Doubling) and LCP',
  summary: 'Sort all suffixes of a string by doubling the compared prefix length each round; with the LCP array this answers repeated-substring and search questions.',
  content: {
    introduction: `The **suffix array** of a string lists the starting positions of all its suffixes in **sorted (lexicographic) order**. For "banana": suffixes a, ana, anana, banana, na, nana start at 5, 3, 1, 0, 4, 2.

Comparing whole suffixes naively makes sorting O(n² log n). **Prefix doubling** sorts in rounds: after the round for length k, every suffix has a **rank** describing the order of its first k characters. The order of the first **2k** characters is the order of the **pair** (rank of the first k, rank of the next k) — two numbers instead of a string. Doubling k each round gives at most ⌈log₂ n⌉ rounds: **O(n log² n)** with comparison sorting (O(n log n) with radix sort).

The **LCP array** stores the length of the longest common prefix of each suffix with the previous one in sorted order. **Kasai’s algorithm** computes it in O(n) using the fact that LCP drops by at most 1 when moving from suffix i to suffix i + 1. The largest LCP value gives the **longest repeated substring**.`,
    motivation: 'Suffix arrays are the memory-efficient alternative to suffix trees: they power full-text search, genome indexing, data compression (Burrows–Wheeler transform) and plagiarism detection.',
    realWorld: ['Full-text indexes and fast substring search', 'Genome assembly and read alignment', 'Burrows–Wheeler transform (bzip2)', 'Longest repeated or common substrings', 'Plagiarism and duplicate detection'],
    concepts: ['Suffixes and lexicographic order', 'Ranks of k-character prefixes', 'Doubling: (rank[i], rank[i + k]) pairs', 'O(log n) rounds', 'LCP array (Kasai)', 'Binary search over suffixes for pattern search'],
    howItWorks: ['Rank each suffix by its first character.', 'Repeatedly sort by the pair (rank[i], rank[i + k]) (−1 if past the end) and re-rank; double k.', 'Stop when all ranks are distinct.', 'Kasai: walk suffixes in text order, extend the common prefix with the previous suffix in sorted order, decrease by one for the next.'],
    complexity: {
      rows: [
        { label: 'Prefix doubling', value: 'O(n log² n)', note: 'O(n log n) with radix sort; ⌈log₂ n⌉ rounds.' },
        { label: 'LCP (Kasai)', value: 'O(n)', note: '' },
        { label: 'Pattern search', value: 'O(m log n)', note: 'Binary search over the sorted suffixes.' },
        { label: 'Space', value: 'O(n)', note: 'Much less than a suffix tree.' },
      ],
      properties: ['Equivalent to a suffix tree’s leaf order', 'Compact'],
    },
    advantages: ['Small memory footprint', 'Simple to build', 'With LCP: many string problems in linear time'],
    limitations: ['Static text', 'Pattern search is O(m log n) rather than O(m)', 'Linear-time constructions (SA-IS) are intricate'],
    mistakes: [
      { mistake: 'Sorting only by the first k characters forever.', fix: 'Each round must use the pair (rank[i], rank[i + k]) and then DOUBLE k.' },
      { mistake: 'Treating a missing second half (past the end) as rank 0.', fix: 'Use −1 so shorter suffixes come first.' },
      { mistake: 'Recomputing every LCP from scratch.', fix: 'Kasai’s trick keeps it O(n).' },
    ],
  },
  visual: {
    fields: [letters(10)],
    defaults: { s: 'banana' },
    presets: [
      { label: '"banana"', input: { s: 'banana' } },
      { label: '"mississippi"', input: { s: 'mississip' } },
      { label: 'All equal: "aaaaa"', input: { s: 'aaaaa' } },
      { label: 'No repeats: "abcd"', input: { s: 'abcd' } },
    ],
    random: () => ({ s: randStr(Math.random, 'abc', 8) }),
    trace: ({ s }) => traceSuffixArray(s),
    View: DPView,
    legend: [{ mark: 'found', label: 'Positive LCP' }],
  },
  code: {
    pseudo: `rank[i] ← code of s[i]                               //@init
for k ← 1, 2, 4, … do
  sort suffixes by (rank[i], rank[i + k] or −1); re-rank   //@double
  if all ranks distinct then stop
LCP via Kasai                                         //@lcp
return sa, lcp                                        //@done`,
    python: `def suffix_array(s):
    n = len(s)
    rank = [ord(c) for c in s]                         #@init
    sa, k = list(range(n)), 1
    while True:
        key = lambda i: (rank[i], rank[i + k] if i + k < n else -1)
        sa.sort(key=key)
        new = [0] * n
        for j in range(1, n):
            new[sa[j]] = new[sa[j - 1]] + (key(sa[j]) != key(sa[j - 1]))
        rank, k = new, k * 2                           #@double
        if rank[sa[-1]] == n - 1:
            break
    lcp, h = [0] * n, 0
    for i in range(n):
        if rank[i] > 0:
            j = sa[rank[i] - 1]
            while i + h < n and j + h < n and s[i + h] == s[j + h]:
                h += 1
            lcp[rank[i]] = h                           #@lcp
            h = max(h - 1, 0)
        else:
            h = 0
    return sa, lcp                                     #@done


print(suffix_array("banana"))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <string>
#include <utility>
#include <vector>
using namespace std;

int main() {
    string s = "banana";
    int n = s.size();
    vector<int> sa(n), rank_(n), tmp(n);
    for (int i = 0; i < n; i++) { sa[i] = i; rank_[i] = s[i]; }        //@init
    for (int k = 1; ; k <<= 1) {
        auto key = [&](int i) { return make_pair(rank_[i], i + k < n ? rank_[i + k] : -1); };
        sort(sa.begin(), sa.end(), [&](int a, int b) { return key(a) < key(b); });
        tmp[sa[0]] = 0;
        for (int j = 1; j < n; j++) tmp[sa[j]] = tmp[sa[j - 1]] + (key(sa[j]) != key(sa[j - 1]));
        rank_ = tmp;                                                   //@double
        if (rank_[sa[n - 1]] == n - 1) break;
    }
    vector<int> lcp(n, 0);
    for (int i = 0, h = 0; i < n; i++) {
        if (rank_[i] > 0) { int j = sa[rank_[i] - 1]; while (i + h < n && j + h < n && s[i + h] == s[j + h]) h++; lcp[rank_[i]] = h; if (h) h--; }   //@lcp
        else h = 0;
    }
    for (int x : sa) cout << x << " ";
    cout << "|";
    for (int x : lcp) cout << " " << x;
    cout << endl;                                                      //@done
}`,
    java: `import java.util.*;

public class SuffixArray {
    public static void main(String[] args) {
        String s = "banana";
        int n = s.length();
        Integer[] sa = new Integer[n]; int[] rank = new int[n];
        for (int i = 0; i < n; i++) { sa[i] = i; rank[i] = s.charAt(i); }   //@init
        for (int k = 1; ; k <<= 1) {
            final int kk = k; final int[] r = rank;
            Comparator<Integer> cmp = Comparator.<Integer>comparingInt(i -> r[i]).thenComparingInt(i -> i + kk < n ? r[i + kk] : -1);
            Arrays.sort(sa, cmp);
            int[] tmp = new int[n];
            for (int j = 1; j < n; j++) tmp[sa[j]] = tmp[sa[j - 1]] + (cmp.compare(sa[j - 1], sa[j]) != 0 ? 1 : 0);
            rank = tmp;                                                      //@double
            if (rank[sa[n - 1]] == n - 1) break;
        }
        int[] lcp = new int[n];
        for (int i = 0, h = 0; i < n; i++) {
            if (rank[i] > 0) { int j = sa[rank[i] - 1]; while (i + h < n && j + h < n && s.charAt(i + h) == s.charAt(j + h)) h++; lcp[rank[i]] = h; if (h > 0) h--; }   //@lcp
            else h = 0;
        }
        System.out.println(Arrays.toString(sa) + " " + Arrays.toString(lcp));   //@done
    }
}`,
  },
  lineNotes: {
    init: 'Round 0: rank by the first character.',
    double: 'Pairs of ranks of k characters decide the order of 2k characters.',
    lcp: 'Kasai reuses the previous common prefix minus one.',
    done: 'Sorted suffixes plus their common prefixes.',
  },
  predict: { misconceptions: saMisconceptions },
  practice: (rng) => [
    { id: 'sa-mcq-1', type: 'mcq', prompt: 'Suffix array of "banana"?', options: ['[0, 1, 2, 3, 4, 5]', '[5, 3, 1, 0, 4, 2]', '[1, 3, 5, 0, 2, 4]', '[5, 4, 3, 2, 1, 0]'], answer: 1, explanation: 'a, ana, anana, banana, na, nana.', hint: 'Sort the suffixes alphabetically.', check: () => traceSuffixArray('banana').at(-1).vars.sa.join() === '5,3,1,0,4,2' },
    { id: 'sa-mcq-2', type: 'mcq', prompt: 'After the round for length k, what pair sorts the suffixes by their first 2k characters?', options: ['(rank[i], i)', '(rank[i], rank[i + k])', '(rank[i + k], rank[i])', '(s[i], s[i + k])'], answer: 1, explanation: 'The first k characters, then the next k characters.', hint: 'Split 2k into two halves.' },
    { id: 'sa-mcq-3', type: 'mcq', prompt: 'What does the largest value in the LCP array give?', options: ['The number of distinct characters', 'The length of the longest repeated substring', 'The longest palindrome', 'The number of suffixes'], answer: 1, explanation: 'Two suffixes sharing a prefix of length L means that substring occurs twice.', hint: 'Adjacent sorted suffixes share prefixes.' },
    traceState({
      id: 'sa-trace-1', trace: (i) => traceSuffixArray(i.s), input: { s: 'abcab' }, rng,
      randomInput: (r) => ({ s: randStr(r, 'abc', randInt(r, 5, 7)) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.sa,
      prompt: (i) => `Type the suffix array of "${i.s}" (starting positions of the suffixes in sorted order).`,
      explanation: (i) => `[${traceSuffixArray(i.s).at(-1).vars.sa.join(', ')}].`,
      hint: 'Write out every suffix and sort them like dictionary words (a prefix comes first).',
    }),
    predictNext({
      id: 'sa-next-1', trace: (i) => traceSuffixArray(i.s), input: { s: 'mississip' }, rng,
      randomInput: (r) => ({ s: randStr(r, 'ab', randInt(r, 7, 10)) }),
      inputLabel: (i) => `"${i.s}"`,
      pickIndex: after(['double'], 2),
      misconceptions: saMisconceptions,
    }),
    { id: 'sa-err-1', type: 'find-error', prompt: 'This prefix-doubling loop never finishes on "aaaa". Which line is wrong?', code: `k = 1
while True:
    sa.sort(key=lambda i: (rank[i], rank[i + k] if i + k < n else -1))
    rank = rerank(sa)
    if all_distinct(rank):
        break`, options: ['k = 1', 'sa.sort(...)', 'rank = rerank(sa)', 'k is never doubled'], answer: 3, explanation: 'Without k *= 2 every round compares the same 2 characters, so equal-prefix suffixes stay tied forever.', hint: 'What must grow each round?' },
  ],
};

// ── Suffix tree ─────────────────────────────────────────────────────────────
function stMisconceptions({ next, steps }) {
  if (next.line !== 'split') return [];
  const m = next.message.match(/^Suffix (\d+) "([^"]*)":/);
  return realWording(steps, [`Suffix ${m[1]} "${m[2]}": follow matching edges from the root, then new leaf "${m[2]}".`], next);   // misses the shared prefix
}

export const suffixTree = {
  topicId: 'string-algorithms',
  subtopicId: 'suffix-tree',
  title: 'Suffix Tree (Compressed Trie of All Suffixes)',
  summary: 'Insert every suffix into a trie and compress single-child chains into labelled edges; then any substring search walks down in O(m) and the leaves below give every occurrence.',
  content: {
    introduction: `A **suffix tree** is a trie of all suffixes of a string — with every chain of single-child nodes **compressed into one edge labelled by a substring**. A terminator **$** (not in the alphabet) makes sure every suffix ends at its own **leaf**, so a string of length n gives exactly **n + 1 leaves** and at most n internal nodes.

Because every substring is a prefix of some suffix, **"does P occur?" means "can P be spelled from the root?"** — a walk of O(m) characters. The **leaves below** the stopping point are exactly the starting positions of the occurrences.

This lesson builds the tree in the most direct way: insert suffix 0, 1, 2, … one at a time, walking down matching edges and **splitting an edge** where the new suffix diverges. That is O(n²) — fine for learning. **Ukkonen’s algorithm** builds the same tree in O(n) with suffix links and an "active point", and is what libraries use.`,
    motivation: 'Suffix trees answer a huge range of string questions in linear time: substring search, longest repeated substring, longest common substring of two strings, counting distinct substrings. They are the conceptual parent of suffix arrays.',
    realWorld: ['Genome search and comparison', 'Full-text search engines (as suffix arrays in practice)', 'Longest common substring / plagiarism detection', 'Data compression', 'Bioinformatics motif finding'],
    concepts: ['Trie of suffixes', 'Edge compression (substring labels)', 'Terminator $', 'n + 1 leaves, ≤ n internal nodes', 'Edge splitting on divergence', 'O(m) search, occurrences = leaves below'],
    howItWorks: ['Append $ to the text.', 'For each suffix: walk down from the root along edges whose labels match.', 'If the suffix diverges in the middle of an edge, split the edge there and attach a new leaf; if it diverges at a node, attach a new leaf.', 'Search: walk the pattern; collect the leaf numbers below the end point.'],
    complexity: {
      rows: [
        { label: 'Naive construction (this lesson)', value: 'O(n²)', note: 'Each suffix walks from the root.' },
        { label: 'Ukkonen / McCreight', value: 'O(n)', note: 'Suffix links and an active point.' },
        { label: 'Search for a pattern of length m', value: 'O(m + occ)', note: 'Walk, then list the leaves.' },
        { label: 'Nodes', value: '≤ 2n + 1', note: 'Thanks to compression (checked by the tests).' },
      ],
      properties: ['Exactly one leaf per suffix', 'Compressed edges'],
    },
    advantages: ['Linear-time answers to many string questions', 'Search time independent of the text length', 'Rich structure (LCA of leaves = longest common prefix)'],
    limitations: ['Large memory (often 10–20 bytes per character)', 'Linear-time construction is intricate', 'Suffix arrays are usually preferred in practice'],
    mistakes: [
      { mistake: 'Forgetting the terminator $.', fix: 'Without it a suffix can end inside an edge and have no leaf.' },
      { mistake: 'Storing every edge label as a copied string.', fix: 'Store (start, end) indices into the text to keep O(n) space.' },
      { mistake: 'Counting occurrences by the nodes on the search path.', fix: 'Occurrences are the LEAVES below where the search ends.' },
    ],
  },
  visual: {
    fields: [textField('text', 'Text', { maxLength: 8, allowed: /^[a-z]+$/, allowedLabel: 'lowercase letters' }, 'Up to 8 lowercase letters'), textField('pattern', 'Search for', { maxLength: 4, allowed: /^[a-z]+$/, allowedLabel: 'lowercase letters' }, 'Up to 4 letters')],
    defaults: { text: 'banana', pattern: 'an' },
    presets: [
      { label: '"banana", search "an"', input: { text: 'banana', pattern: 'an' } },
      { label: '"abab", search "ab"', input: { text: 'abab', pattern: 'ab' } },
      { label: 'Not present', input: { text: 'banana', pattern: 'nab' } },
    ],
    random: () => ({ text: randStr(Math.random, 'ab', 6), pattern: randStr(Math.random, 'ab', 2) }),
    trace: ({ text, pattern }) => traceSuffixTree(text, pattern),
    View: TreeView,
    legend: [{ mark: 'found', label: 'Just added' }, { mark: 'active', label: 'Search path' }],
  },
  code: {
    pseudo: `s ← text + "$"; root ← empty node                     //@init
for i ← 0 to |s| − 1 do
  walk suffix s[i…] down matching edges
  if it diverges inside an edge: split it, add a leaf   //@split
  else add a leaf at the current node                  //@leaf
search(P): walk P; occurrences = leaves below           //@query
                                                       //@done`,
    python: `class Node:
    def __init__(self, label="", leaf=None):
        self.label, self.children, self.leaf = label, {}, leaf


def build(text):
    s = text + "$"
    root = Node()                                      #@init
    for i in range(len(s)):
        node, k = root, i
        while True:
            child = node.children.get(s[k])
            if child is None:
                node.children[s[k]] = Node(s[k:], i)   #@leaf
                break
            m = 0
            while m < len(child.label) and s[k + m] == child.label[m]:
                m += 1
            if m == len(child.label):
                node, k = child, k + m
                continue
            mid = Node(child.label[:m])
            node.children[s[k]] = mid
            child.label = child.label[m:]
            mid.children[child.label[0]] = child
            mid.children[s[k + m]] = Node(s[k + m:], i)   #@split
            break
    return root


def search(root, p):
    node, k = root, 0
    while k < len(p):
        child = node.children.get(p[k])
        if child is None or not (child.label[:len(p) - k] == p[k:k + len(child.label)]):
            return []
        node, k = child, k + len(child.label)

    def leaves(x):
        return [x.leaf] if not x.children else [l for c in x.children.values() for l in leaves(c)]
    return sorted(leaves(node))                        #@query


print(search(build("banana"), "an"), search(build("abab"), "ab"))   #@done`,
    cpp: `#include <algorithm>
#include <iostream>
#include <map>
#include <string>
#include <vector>
using namespace std;

struct Node { string label; map<char, Node*> ch; int leaf = -1; };

Node* build(const string& text) {
    string s = text + "$";
    Node* root = new Node();                                           //@init
    for (int i = 0; i < (int)s.size(); i++) {
        Node* node = root; int k = i;
        while (true) {
            auto it = node->ch.find(s[k]);
            if (it == node->ch.end()) { Node* leaf = new Node{s.substr(k)}; leaf->leaf = i; node->ch[s[k]] = leaf; break; }   //@leaf
            Node* child = it->second; int m = 0;
            while (m < (int)child->label.size() && s[k + m] == child->label[m]) m++;
            if (m == (int)child->label.size()) { node = child; k += m; continue; }
            Node* mid = new Node{child->label.substr(0, m)};
            node->ch[s[k]] = mid;
            child->label = child->label.substr(m); mid->ch[child->label[0]] = child;
            Node* leaf = new Node{s.substr(k + m)}; leaf->leaf = i; mid->ch[s[k + m]] = leaf;   //@split
            break;
        }
    }
    return root;
}

void leaves(Node* x, vector<int>& out) { if (x->ch.empty()) out.push_back(x->leaf); for (auto& [c, y] : x->ch) leaves(y, out); }

vector<int> search(Node* root, const string& p) {
    Node* node = root; int k = 0;
    while (k < (int)p.size()) {
        auto it = node->ch.find(p[k]);
        if (it == node->ch.end()) return {};
        Node* child = it->second;
        for (int m = 0; m < (int)child->label.size() && k + m < (int)p.size(); m++) if (child->label[m] != p[k + m]) return {};
        node = child; k += child->label.size();
    }
    vector<int> out; leaves(node, out); sort(out.begin(), out.end());
    return out;                                                        //@query
}

int main() {
    for (int x : search(build("banana"), "an")) cout << x << " ";
    cout << "|";
    for (int x : search(build("abab"), "ab")) cout << " " << x;
    cout << endl;                                                      //@done
}`,
    java: `import java.util.*;

public class SuffixTree {
    static class Node { String label; TreeMap<Character, Node> ch = new TreeMap<>(); int leaf = -1; Node(String l) { label = l; } }

    static Node build(String text) {
        String s = text + "$";
        Node root = new Node("");                                            //@init
        for (int i = 0; i < s.length(); i++) {
            Node node = root; int k = i;
            while (true) {
                Node child = node.ch.get(s.charAt(k));
                if (child == null) { Node leaf = new Node(s.substring(k)); leaf.leaf = i; node.ch.put(s.charAt(k), leaf); break; }   //@leaf
                int m = 0;
                while (m < child.label.length() && s.charAt(k + m) == child.label.charAt(m)) m++;
                if (m == child.label.length()) { node = child; k += m; continue; }
                Node mid = new Node(child.label.substring(0, m));
                node.ch.put(s.charAt(k), mid);
                child.label = child.label.substring(m); mid.ch.put(child.label.charAt(0), child);
                Node leaf = new Node(s.substring(k + m)); leaf.leaf = i; mid.ch.put(s.charAt(k + m), leaf);   //@split
                break;
            }
        }
        return root;
    }

    static void leaves(Node x, List<Integer> out) { if (x.ch.isEmpty()) out.add(x.leaf); for (Node y : x.ch.values()) leaves(y, out); }

    static List<Integer> search(Node root, String p) {
        Node node = root; int k = 0;
        while (k < p.length()) {
            Node child = node.ch.get(p.charAt(k));
            if (child == null) return List.of();
            for (int m = 0; m < child.label.length() && k + m < p.length(); m++) if (child.label.charAt(m) != p.charAt(k + m)) return List.of();
            node = child; k += child.label.length();
        }
        List<Integer> out = new ArrayList<>(); leaves(node, out); Collections.sort(out);
        return out;                                                          //@query
    }

    public static void main(String[] args) {
        System.out.println(search(build("banana"), "an") + " " + search(build("abab"), "ab"));   //@done
    }
}`,
  },
  lineNotes: {
    init: 'The root; $ guarantees a leaf per suffix.',
    split: 'The new suffix shares part of an edge: split it and branch off.',
    leaf: 'No edge starts with the next character: attach a new leaf.',
    query: 'Every leaf below the end of the walk is an occurrence.',
    done: 'n + 1 leaves for a text of length n.',
  },
  predict: { misconceptions: stMisconceptions },
  practice: (rng) => [
    { id: 'stree-mcq-1', type: 'mcq', prompt: 'Why append $ to the text?', options: ['To mark the root', 'So every suffix ends at its own leaf (no suffix is a prefix of another)', 'To make the alphabet bigger', 'It speeds up searching'], answer: 1, explanation: 'Without $, "a" in "aa" would end inside the edge of "aa".', hint: 'Is "na" a prefix of another suffix of "banana"?' },
    { id: 'stree-mcq-2', type: 'mcq', prompt: 'How many leaves does the suffix tree of "banana$" have?', options: ['6', '7', '10', '13'], answer: 1, explanation: 'One per suffix of "banana$": 7.', hint: 'Count the suffixes, including "$".', check: () => traceSuffixTree('banana', 'a').at(-1).vars.leaves === 7 },
    { id: 'stree-mcq-3', type: 'mcq', prompt: 'After walking the pattern from the root, where are its occurrences?', options: ['On the path just walked', 'At the leaves below the end point', 'At the root', 'At every internal node'], answer: 1, explanation: 'Each leaf below is a suffix that starts with the pattern.', hint: 'Every substring is a prefix of a suffix.' },
    traceState({
      id: 'stree-trace-1', trace: (i) => traceSuffixTree(i.text, i.pattern), input: { text: 'banana', pattern: 'ana' }, rng,
      randomInput: (r) => ({ text: randStr(r, 'ab', randInt(r, 5, 8)), pattern: randStr(r, 'ab', 2) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.positions,
      prompt: (i) => `Using the suffix tree of "${i.text}$", type every starting position of "${i.pattern}" (leaf numbers below the search point), in increasing order.`,
      explanation: (i) => `[${traceSuffixTree(i.text, i.pattern).at(-1).vars.positions.join(', ')}].`,
      hint: 'Occurrences may overlap.',
    }),
    predictNext({
      id: 'stree-next-1', trace: (i) => traceSuffixTree(i.text, i.pattern), input: { text: 'banana', pattern: 'an' }, rng,
      randomInput: (r) => ({ text: randStr(r, 'ab', 7), pattern: 'ab' }),
      inputLabel: (i) => `text "${i.text}$"`,
      pickIndex: after(['split'], 1),
      misconceptions: stMisconceptions,
    }),
    { id: 'stree-err-1', type: 'find-error', prompt: 'This count of occurrences is too small. Which line is wrong?', code: `node = walk(root, pattern)
if node is None:
    return 0
return 1 if node.leaf is not None else 0`, options: ['node = walk(root, pattern)', 'if node is None:', 'return 0', 'return 1 if node.leaf is not None else 0'], answer: 3, explanation: 'Count ALL leaves in the subtree below the end of the walk.', hint: 'How many suffixes start with the pattern?' },
  ],
};

export default [manacher, suffixArray, suffixTree];
