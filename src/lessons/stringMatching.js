import { RK_BASE, RK_MOD, prefixFunction, traceKmp, traceNaiveMatch, traceRabinKarp, traceZ } from '../algorithms/stringMatching';
import { StringView } from '../engine/views/StructureViews';
import { textField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const fields = [
  textField('text', 'Text', { maxLength: 20, allowed: /^[^$]*$/, allowedLabel: 'characters other than $' }, 'Up to 20 characters'),
  textField('pattern', 'Pattern', { maxLength: 6, allowed: /^[^$]*$/, allowedLabel: 'characters other than $' }, 'Up to 6 characters'),
];
const validate = ({ text, pattern }) => (pattern.length > text.length ? 'The pattern must not be longer than the text.' : null);
const randStr = (r, alpha, n) => Array.from({ length: n }, () => alpha[randInt(r, 0, alpha.length - 1)]).join('');
const randomPair = (r) => { const pattern = randStr(r, 'ab', randInt(r, 2, 3)); return { text: randStr(r, 'ab', 12), pattern }; };
const pickAfter = (lines, minK = 2, extra = () => true) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) && extra(steps[k + 1]) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const shared = { realWorld: ['Find (Ctrl+F) in editors and browsers', 'grep and log search', 'DNA and protein sequence search', 'Plagiarism and duplicate detection', 'Intrusion detection (signature matching in network traffic)'] };

// ── Naive ───────────────────────────────────────────────────────────────────
function naiveMisconceptions({ next, input }) {
  const { text, pattern } = input;
  const m = pattern.length;
  const { s, matched: j } = next.vars;
  const out = [];
  if (next.line === 'mismatch' && j + 1 < m) out.push(`Shift ${s}: ${j + 1} character${j + 1 === 1 ? '' : 's'} match, then text[${s + j + 1}] = '${text[s + j + 1]}' ≠ pattern[${j + 1}] = '${pattern[j + 1]}'. Move the pattern one place right.`); // miscounts the matches
  if (next.line === 'mismatch' && j >= 1) out.push(`Shift ${s}: all ${m} characters match — "${pattern}" occurs at index ${s}.`); // stops after the first matching characters
  return out;
}

export const naiveMatching = {
  topicId: 'strings',
  subtopicId: 'pattern-matching',
  title: 'Pattern Matching (Naive / Brute Force)',
  summary: 'Slide the pattern along the text and compare character by character — simple, and the baseline every faster algorithm improves on.',
  content: {
    introduction: `**Pattern matching** asks where a **pattern** P (length m) occurs inside a **text** T (length n). The **naive** (brute-force) algorithm tries every **shift** s = 0 … n − m: it compares P[0], P[1], … with T[s], T[s + 1], … and stops at the first mismatch. If all m characters match, P occurs at s.

Its weakness: after a mismatch it moves the pattern **one place** and starts comparing **from the beginning again**, forgetting everything it just learned. On inputs like T = "aaaaaaaab", P = "aaab" almost every shift compares m characters: **O((n − m + 1) · m)**.

On ordinary text mismatches happen early, so the naive method is often fast in practice — but KMP, Rabin–Karp and the Z-algorithm guarantee **O(n + m)** (expected, for Rabin–Karp).`,
    motivation: 'Understanding exactly where the naive algorithm wastes work — re-reading characters it has already matched — is what makes KMP, Z and Rabin–Karp make sense.',
    ...shared,
    concepts: ['Text, pattern and shift', 'Character-by-character comparison', 'Early exit on mismatch', 'Overlapping occurrences', 'Worst case O((n − m + 1) · m)', 'Why the naive method forgets information'],
    howItWorks: ['For each shift s from 0 to n − m:', 'compare pattern[j] with text[s + j] for j = 0, 1, … until a mismatch or j = m;', 'if j reached m, report an occurrence at s;', 'move to shift s + 1 (occurrences may overlap).'],
    complexity: {
      rows: [
        { label: 'Worst case', value: 'O((n − m + 1) · m)', note: 'e.g. text "aaaa…ab", pattern "aa…ab".' },
        { label: 'Typical text', value: '≈ O(n)', note: 'Most shifts fail on the first character or two.' },
        { label: 'Extra space', value: 'O(1)', note: 'No preprocessing.' },
      ],
      properties: ['No preprocessing', 'Finds overlapping matches', 'Baseline algorithm'],
    },
    advantages: ['Trivial to write and to get right', 'No extra memory', 'Fast enough for short patterns and ordinary text'],
    limitations: ['Quadratic on repetitive inputs', 'Re-reads text characters it has already seen'],
    mistakes: [
      { mistake: 'Looping shifts up to n instead of n − m.', fix: 'At s > n − m the pattern sticks out of the text.' },
      { mistake: 'Jumping the shift past the whole match (s += m) after an occurrence.', fix: 'That misses overlapping matches such as "aa" in "aaa".' },
      { mistake: 'Declaring a match after the first character agrees.', fix: 'All m characters must match.' },
    ],
  },
  visual: {
    fields, validate,
    defaults: { text: 'abracadabra', pattern: 'abra' },
    presets: [
      { label: '"abra" in "abracadabra"', input: { text: 'abracadabra', pattern: 'abra' } },
      { label: 'Worst case: "aaab" in "aaaaaaab"', input: { text: 'aaaaaaab', pattern: 'aaab' } },
      { label: 'Overlapping: "aa" in "aaaa"', input: { text: 'aaaa', pattern: 'aa' } },
      { label: 'Not present', input: { text: 'hello world', pattern: 'xyz' } },
    ],
    random: () => randomPair(Math.random),
    trace: ({ text, pattern }) => traceNaiveMatch(text, pattern),
    View: StringView,
    legend: [{ mark: 'found', label: 'Matching characters' }, { mark: 'compare', label: 'Mismatch' }],
  },
  code: {
    pseudo: `function naiveSearch(T, P)                           //@init
  for s ← 0 to n − m do
    j ← 0
    while j < m and T[s + j] = P[j] do j ← j + 1
    if j = m then report s                           //@found
    else mismatch at j: try the next shift           //@mismatch
  return all reported shifts                         //@done`,
    python: `def naive_search(text, pattern):
    n, m = len(text), len(pattern)                     #@init
    matches = []
    for s in range(n - m + 1):
        j = 0
        while j < m and text[s + j] == pattern[j]:
            j += 1
        if j == m:
            matches.append(s)                          #@found
        else:
            pass  # mismatch: next shift               #@mismatch
    return matches                                     #@done


print(naive_search("abracadabra", "abra"))`,
    cpp: `#include <iostream>
#include <string>
#include <vector>
using namespace std;

vector<int> naiveSearch(const string& text, const string& pattern) {
    int n = text.size(), m = pattern.size();                          //@init
    vector<int> matches;
    for (int s = 0; s + m <= n; s++) {
        int j = 0;
        while (j < m && text[s + j] == pattern[j]) j++;
        if (j == m) matches.push_back(s);                             //@found
        else { /* mismatch: next shift */ }                           //@mismatch
    }
    return matches;                                                   //@done
}

int main() {
    for (int s : naiveSearch("abracadabra", "abra")) cout << s << " ";
    cout << endl;
}`,
    java: `import java.util.*;

public class NaiveSearch {
    static List<Integer> naiveSearch(String text, String pattern) {
        int n = text.length(), m = pattern.length();                     //@init
        List<Integer> matches = new ArrayList<>();
        for (int s = 0; s + m <= n; s++) {
            int j = 0;
            while (j < m && text.charAt(s + j) == pattern.charAt(j)) j++;
            if (j == m) matches.add(s);                                  //@found
            else { /* mismatch: next shift */ }                          //@mismatch
        }
        return matches;                                                  //@done
    }

    public static void main(String[] args) {
        System.out.println(naiveSearch("abracadabra", "abra"));
    }
}`,
  },
  lineNotes: {
    init: 'Try every place the pattern could start.',
    found: 'Every character matched: an occurrence.',
    mismatch: 'A character differs: this shift fails; the next shift starts comparing from scratch.',
    done: 'All shifts tried.',
  },
  predict: { misconceptions: naiveMisconceptions },
  practice: (rng) => [
    { id: 'nm-mcq-1', type: 'mcq', prompt: 'How many shifts does the naive algorithm try for a text of length n and a pattern of length m?', options: ['n', 'n − m + 1', 'm', 'n · m'], answer: 1, explanation: 'Shifts 0, 1, …, n − m.', hint: 'Where is the last place the pattern still fits?' },
    { id: 'nm-mcq-2', type: 'mcq', prompt: 'Where does "aa" occur in "aaaa"?', options: ['0', '0 and 2', '0, 1 and 2', '1'], answer: 2, explanation: 'Occurrences may overlap: shifts 0, 1 and 2 all match.', hint: 'Do not skip past a match.', check: () => traceNaiveMatch('aaaa', 'aa').at(-1).vars.matches.join() === '0,1,2' },
    { id: 'nm-mcq-3', type: 'mcq', prompt: 'Which input makes the naive algorithm slowest?', options: ['Text "abcdefgh", pattern "xyz"', 'Text "aaaaaaab", pattern "aaab"', 'Text "abab", pattern "ab"', 'Pattern longer than the text'], answer: 1, explanation: 'Almost every shift matches 3 characters before failing on the last one.', hint: 'When does every shift compare many characters?' },
    traceState({
      id: 'nm-trace-1', trace: (i) => traceNaiveMatch(i.text, i.pattern), input: { text: 'aaaaaaab', pattern: 'aaab' }, rng,
      randomInput: (r) => randomPair(r),
      pick: (s) => s.at(-1), select: (s) => [s.counters['character comparisons']],
      prompt: (i) => `Naive search for "${i.pattern}" in "${i.text}". How many character comparisons are made in total?`,
      explanation: (i) => `${traceNaiveMatch(i.text, i.pattern).at(-1).counters['character comparisons']}: each shift compares until the first mismatch (or the full pattern).`,
      hint: 'For each shift count the matching characters plus the one mismatch.',
    }),
    predictNext({
      id: 'nm-next-1', trace: (i) => traceNaiveMatch(i.text, i.pattern), input: { text: 'abracadabra', pattern: 'abra' }, rng,
      randomInput: (r) => randomPair(r),
      inputLabel: (i) => `text "${i.text}", pattern "${i.pattern}"`,
      pickIndex: pickAfter(['mismatch', 'found']),
      misconceptions: naiveMisconceptions,
    }),
    { id: 'nm-err-1', type: 'find-error', prompt: 'This search misses overlapping occurrences. Which line is wrong?', code: `s = 0
while s + m <= n:
    if text[s:s + m] == pattern:
        matches.append(s)
        s += m
    else:
        s += 1`, options: ['while s + m <= n:', 'if text[s:s + m] == pattern:', 's += m', 's += 1'], answer: 2, explanation: 'Jumping by m skips matches that overlap the one just found; always move by 1.', hint: 'Try "aa" in "aaa".' },
  ],
};

// ── KMP ─────────────────────────────────────────────────────────────────────
function kmpMisconceptions({ next, input }) {
  const { text, pattern } = input;
  const out = [];
  if (next.line === 'fallback') {
    const { i, j, old } = next.vars;
    if (j !== 0) out.push(`text[${i}] = '${text[i]}' ≠ pattern[${old}] = '${pattern[old]}': keep i, fall back j = lps[${old - 1}] = 0 (the first 0 characters still match).`); // restarts like the naive method
    if (old - 1 !== j) out.push(`text[${i}] = '${text[i]}' ≠ pattern[${old}] = '${pattern[old]}': keep i, fall back j = lps[${old - 1}] = ${old - 1} (the first ${old - 1} characters still match).`); // steps back one
  }
  if (next.line === 'match') {
    const { i, j } = next.vars;
    out.push(`text[${i}] = '${text[i]}' = pattern[${j - 1}]: ${j + 1} characters matched.`); // counts one too many
  }
  return out;
}

export const kmp = {
  topicId: 'string-algorithms',
  subtopicId: 'kmp',
  title: 'Knuth–Morris–Pratt (KMP) String Matching',
  summary: 'Precompute how the pattern overlaps itself, so the text is read once and never re-read: O(n + m).',
  content: {
    introduction: `**KMP** fixes the naive algorithm’s waste. When a mismatch happens after j matched characters, those j characters of the text are **known** — they equal pattern[0..j−1]. KMP asks: what is the longest **proper prefix** of pattern[0..j−1] that is also a **suffix** of it (a **border**)? The pattern can be shifted so that this prefix lines up with the text it already matched, and comparison continues **without moving the text pointer back**.

These border lengths are precomputed in the **prefix function** (also called the failure function or **lps** array):

**lps[i]** = length of the longest proper prefix of pattern[0..i] that is also a suffix of pattern[0..i].

For "ababaca": lps = [0, 0, 1, 2, 3, 0, 1].

Search: keep j = characters matched. On a match, j++. On a mismatch with j > 0, set **j = lps[j − 1]** and try the same text character again; with j = 0 just move on. When j = m, report an occurrence and continue with j = lps[m − 1].`,
    motivation: 'KMP is the classic example of preprocessing a pattern to get a linear-time guarantee, and its prefix function reappears in string periods, the Aho–Corasick automaton and many competitive-programming tricks.',
    ...shared,
    concepts: ['Proper prefix, suffix and border', 'Prefix function (lps / failure function)', 'Never moving back in the text', 'Fallback j = lps[j − 1]', 'Amortised analysis (j rises at most n times)', 'O(n + m) time, O(m) space'],
    howItWorks: ['Build lps with the same idea, matching the pattern against itself.', 'Scan the text with i; j counts matched pattern characters.', 'Match: j++ (report when j = m, then j = lps[m − 1]).', 'Mismatch: if j > 0, j = lps[j − 1] and retry text[i]; else move to the next text character.'],
    complexity: {
      rows: [
        { label: 'Prefix function', value: 'O(m)', note: 'Amortised: k increases at most m times.' },
        { label: 'Search', value: 'O(n)', note: 'i only moves forward; fallbacks are paid for by earlier matches.' },
        { label: 'Total comparisons', value: '≤ 2n + 2m', note: 'Checked by a test on random inputs.' },
        { label: 'Space', value: 'O(m)', note: 'The lps array.' },
      ],
      properties: ['Worst-case linear', 'Streams the text (never re-reads it)', 'Deterministic'],
    },
    advantages: ['Guaranteed O(n + m)', 'Works on a stream: the text can be read once, character by character', 'Prefix function is useful on its own (periods, borders)'],
    limitations: ['Harder to get right than the naive method', 'For ordinary text the naive method or Boyer–Moore can be faster in practice', 'One pattern at a time (Aho–Corasick handles many)'],
    mistakes: [
      { mistake: 'Resetting j to 0 after every mismatch.', fix: 'That throws away the matched prefix — it is the naive method again. Use j = lps[j − 1].' },
      { mistake: 'Moving i forward after a fallback.', fix: 'After j = lps[j − 1] the SAME text character is compared again.' },
      { mistake: 'Letting lps[i] count the whole string.', fix: 'Borders are PROPER prefixes: lps[i] ≤ i.' },
    ],
  },
  visual: {
    fields, validate,
    defaults: { text: 'abababcabababa', pattern: 'ababa' },
    presets: [
      { label: '"ababa" in "abababcabababa"', input: { text: 'abababcabababa', pattern: 'ababa' } },
      { label: 'Borders inside the pattern: "abacab"', input: { text: 'abacabacabacab', pattern: 'abacab' } },
      { label: 'Repetitive: "aaab" in "aaaaaaab"', input: { text: 'aaaaaaab', pattern: 'aaab' } },
      { label: 'No border: "abc" in "abdabcabc"', input: { text: 'abdabcabc', pattern: 'abc' } },
    ],
    random: () => randomPair(Math.random),
    trace: ({ text, pattern }) => traceKmp(text, pattern),
    View: StringView,
    legend: [{ mark: 'found', label: 'Matched' }, { mark: 'compare', label: 'Mismatch' }, { mark: 'active', label: 'lps entry used / set' }],
  },
  code: {
    pseudo: `lps[0] ← 0; k ← 0                                   //@lps-init
for i ← 1 to m − 1 do
  while k > 0 and P[i] ≠ P[k] do k ← lps[k − 1]       //@lps-fallback
  if P[i] = P[k] then k ← k + 1
  lps[i] ← k                                          //@lps-set
j ← 0                                                 //@search-init
for i ← 0 to n − 1 do
  while j > 0 and T[i] ≠ P[j] do j ← lps[j − 1]       //@fallback
  if T[i] = P[j] then j ← j + 1                       //@match
  else (j = 0) move on                               //@advance
  if j = m then report i − m + 1; j ← lps[m − 1]      //@found
return the reported positions                        //@done`,
    python: `def prefix_function(p):
    lps = [0] * len(p)                                 #@lps-init
    k = 0
    for i in range(1, len(p)):
        while k > 0 and p[i] != p[k]:
            k = lps[k - 1]                             #@lps-fallback
        if p[i] == p[k]:
            k += 1
        lps[i] = k                                     #@lps-set
    return lps


def kmp_search(text, pattern):
    lps = prefix_function(pattern)
    matches, j = [], 0                                 #@search-init
    for i, ch in enumerate(text):
        while j > 0 and ch != pattern[j]:
            j = lps[j - 1]                             #@fallback
        if ch == pattern[j]:
            j += 1                                     #@match
        else:
            continue                                   #@advance
        if j == len(pattern):
            matches.append(i - j + 1)                  #@found
            j = lps[j - 1]
    return matches                                     #@done


print(prefix_function("ababaca"), kmp_search("abababcabababa", "ababa"))`,
    cpp: `#include <iostream>
#include <string>
#include <vector>
using namespace std;

vector<int> prefixFunction(const string& p) {
    vector<int> lps(p.size(), 0);                                      //@lps-init
    for (int i = 1, k = 0; i < (int)p.size(); i++) {
        while (k > 0 && p[i] != p[k]) k = lps[k - 1];                    //@lps-fallback
        if (p[i] == p[k]) k++;
        lps[i] = k;                                                    //@lps-set
    }
    return lps;
}

vector<int> kmpSearch(const string& text, const string& pattern) {
    vector<int> lps = prefixFunction(pattern), matches;
    int j = 0, m = pattern.size();                                     //@search-init
    for (int i = 0; i < (int)text.size(); i++) {
        while (j > 0 && text[i] != pattern[j]) j = lps[j - 1];           //@fallback
        if (text[i] == pattern[j]) j++;                                //@match
        else continue;                                                 //@advance
        if (j == m) { matches.push_back(i - m + 1); j = lps[j - 1]; }   //@found
    }
    return matches;                                                    //@done
}

int main() {
    for (int x : prefixFunction("ababaca")) cout << x << " ";
    cout << "| ";
    for (int s : kmpSearch("abababcabababa", "ababa")) cout << s << " ";
    cout << endl;
}`,
    java: `import java.util.*;

public class Kmp {
    static int[] prefixFunction(String p) {
        int[] lps = new int[p.length()];                                   //@lps-init
        for (int i = 1, k = 0; i < p.length(); i++) {
            while (k > 0 && p.charAt(i) != p.charAt(k)) k = lps[k - 1];    //@lps-fallback
            if (p.charAt(i) == p.charAt(k)) k++;
            lps[i] = k;                                                    //@lps-set
        }
        return lps;
    }

    static List<Integer> kmpSearch(String text, String pattern) {
        int[] lps = prefixFunction(pattern);
        List<Integer> matches = new ArrayList<>();
        int j = 0, m = pattern.length();                                   //@search-init
        for (int i = 0; i < text.length(); i++) {
            while (j > 0 && text.charAt(i) != pattern.charAt(j)) j = lps[j - 1];   //@fallback
            if (text.charAt(i) == pattern.charAt(j)) j++;                  //@match
            else continue;                                                 //@advance
            if (j == m) { matches.add(i - m + 1); j = lps[j - 1]; }         //@found
        }
        return matches;                                                    //@done
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(prefixFunction("ababaca")) + " " + kmpSearch("abababcabababa", "ababa"));
    }
}`,
  },
  lineNotes: {
    'lps-init': 'A single character has no proper border.',
    'lps-fallback': 'The border cannot be extended: try the next shorter border.',
    'lps-set': 'Record the longest border of pattern[0..i].',
    'search-init': 'Scan the text once; j counts matched pattern characters.',
    fallback: 'Mismatch: shift the pattern so its longest border lines up — the text pointer stays.',
    match: 'One more character matched.',
    advance: 'Nothing matched at all: move to the next text character.',
    found: 'The whole pattern matched; continue from its longest border to catch overlaps.',
    done: 'Every text character was compared a bounded number of times.',
  },
  predict: { misconceptions: kmpMisconceptions },
  practice: (rng) => [
    { id: 'kmp-mcq-1', type: 'mcq', prompt: 'What is the prefix function (lps) of "ababaca"?', options: ['[0, 0, 1, 2, 3, 0, 1]', '[0, 1, 2, 3, 4, 5, 6]', '[0, 0, 1, 1, 2, 0, 1]', '[1, 0, 1, 2, 3, 0, 1]'], answer: 0, explanation: 'e.g. lps[4] = 3: "aba" is both a prefix and a suffix of "ababa".', hint: 'For each prefix, find its longest proper border.', check: () => prefixFunction('ababaca').join() === '0,0,1,2,3,0,1' },
    { id: 'kmp-mcq-2', type: 'mcq', prompt: 'After a mismatch with j > 0, what does KMP do?', options: ['Move i back by j', 'Set j = 0', 'Set j = lps[j − 1] and compare the same text character again', 'Skip m characters'], answer: 2, explanation: 'The text pointer never moves back; only the pattern position changes.', hint: 'What does lps[j − 1] remember?' },
    { id: 'kmp-mcq-3', type: 'mcq', prompt: 'Why is KMP O(n + m) even though the inner while loop can run several times?', options: ['It never runs more than once', 'Each fallback lowers j, and j can only have risen n times in total', 'Because lps is sorted', 'It is not — the worst case is O(n · m)'], answer: 1, explanation: 'Amortised analysis: total decreases ≤ total increases ≤ n.', hint: 'How often can j go up?' },
    traceState({
      id: 'kmp-trace-1', trace: (i) => traceKmp(i.pattern, i.pattern), input: { pattern: 'aabaaa' }, rng,
      randomInput: (r) => ({ pattern: randStr(r, 'ab', 6) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.lps,
      prompt: (i) => `Type the prefix function (lps array) of the pattern "${i.pattern}".`,
      explanation: (i) => `[${prefixFunction(i.pattern).join(', ')}].`,
      hint: 'lps[i] = length of the longest proper prefix of pattern[0..i] that is also its suffix.',
    }),
    predictNext({
      id: 'kmp-next-1', trace: (i) => traceKmp(i.text, i.pattern), input: { text: 'abababcabababa', pattern: 'ababa' }, rng,
      randomInput: (r) => randomPair(r),
      inputLabel: (i) => `text "${i.text}", pattern "${i.pattern}" (lps = [${prefixFunction(i.pattern).join(', ')}])`,
      pickIndex: pickAfter(['fallback', 'match'], 2, (s) => s.vars.phase === 'search'),
      misconceptions: kmpMisconceptions,
    }),
    { id: 'kmp-err-1', type: 'find-error', prompt: 'This "KMP" is as slow as the naive search on repetitive text. Which line is wrong?', code: `for i, ch in enumerate(text):
    while j > 0 and ch != pattern[j]:
        j = 0
    if ch == pattern[j]:
        j += 1`, options: ['for i, ch in enumerate(text):', 'while j > 0 and ch != pattern[j]:', 'j = 0', 'if ch == pattern[j]:'], answer: 2, explanation: 'Resetting to 0 forgets the matched prefix and misses matches that start inside it. Use j = lps[j - 1].', hint: 'What should a fallback keep?' },
  ],
};

// ── Rabin–Karp ──────────────────────────────────────────────────────────────
function rkMisconceptions({ cur, next, input }) {
  const out = [];
  if (next.line === 'spurious') out.push(`Shift ${next.vars.s}: hashes equal (${next.vars.hw}); checking the characters confirms a real match at index ${next.vars.s}.`); // trusts the hash
  if (next.line === 'roll' && cur.vars.hw !== undefined) {
    const s = next.vars.s - 1;
    const added = input.text[s + input.pattern.length];
    out.push(`Roll the hash in O(1): remove '${input.text[s]}', shift, add '${added}': ${cur.vars.hw} → ${(cur.vars.hw * RK_BASE + added.codePointAt(0)) % RK_MOD}.`); // forgets to remove the old character
  }
  return out.filter((m) => m !== next.message);
}

export const rabinKarp = {
  topicId: 'string-algorithms',
  subtopicId: 'rabin-karp',
  title: 'Rabin–Karp (Rolling Hash) String Matching',
  summary: 'Compare hashes instead of strings, update the window’s hash in O(1) as it slides, and check characters only when the hashes agree.',
  content: {
    introduction: `**Rabin–Karp** treats each length-m window of the text as a number: its characters are digits in **base b** (here 256), reduced **modulo a prime q** (here 101). If a window’s hash differs from the pattern’s hash, the window **cannot** match — no characters need comparing.

The trick is the **rolling hash**: moving the window one place removes the leading character and appends a new one, so the next hash is computed in **O(1)**:

**h' = ((h − T[s] · b^(m−1)) · b + T[s + m]) mod q**

Equal hashes do **not** prove a match — different strings can collide (a **spurious hit**) — so the characters are then compared. With a good modulus collisions are rare: expected **O(n + m)**; the worst case (every window collides) is O(n · m).`,
    motivation: 'Hashing turns string comparison into number comparison. Rolling hashes power plagiarism detection, many-pattern search, longest-repeated-substring tricks and content-defined chunking in backup and sync tools.',
    ...shared,
    concepts: ['Polynomial hash in base b modulo q', 'Rolling update in O(1)', 'Spurious hits (collisions)', 'Verification on equal hashes', 'Expected vs worst-case time', 'Modular arithmetic'],
    howItWorks: ['Compute the hash of the pattern and of the first window.', 'For each shift: if the hashes differ, skip; if equal, compare the characters to rule out a collision.', 'Roll: subtract the leaving character × b^(m−1), multiply by b, add the entering character, take mod q.'],
    complexity: {
      rows: [
        { label: 'Expected', value: 'O(n + m)', note: 'Few collisions with a good prime modulus.' },
        { label: 'Worst case', value: 'O(n · m)', note: 'If (almost) every window collides — try modulus 3 in the tests.' },
        { label: 'Space', value: 'O(1)', note: 'A few numbers.' },
      ],
      properties: ['Randomised / hashing-based', 'Easily extends to many patterns of the same length', 'Needs verification for correctness'],
    },
    advantages: ['Simple, and great for searching many patterns at once (hash set of pattern hashes)', 'Generalises to 2-D matching', 'Rolling hashes are useful far beyond matching'],
    limitations: ['Collisions cost extra comparisons', 'Adversarial inputs can force the worst case', 'Modular arithmetic needs care to avoid overflow and negative values'],
    mistakes: [
      { mistake: 'Reporting a match as soon as the hashes are equal.', fix: 'Hashes can collide: compare the characters too.' },
      { mistake: 'Forgetting to remove the leaving character when rolling.', fix: 'Subtract T[s] · b^(m−1) before shifting.' },
      { mistake: 'Getting a negative value after subtracting.', fix: 'Add q before taking the modulus.' },
    ],
  },
  visual: {
    fields, validate,
    defaults: { text: 'abracadabra', pattern: 'cad' },
    presets: [
      { label: '"cad" in "abracadabra"', input: { text: 'abracadabra', pattern: 'cad' } },
      { label: 'Several matches: "ab" in "abcabcab"', input: { text: 'abcabcab', pattern: 'ab' } },
      { label: 'A spurious hit: "ju" collides with "ab"', input: { text: 'xjuab', pattern: 'ab' } },
      { label: 'Not present', input: { text: 'hello world', pattern: 'wow' } },
    ],
    random: () => randomPair(Math.random),
    trace: ({ text, pattern }) => traceRabinKarp(text, pattern),
    View: StringView,
    legend: [{ mark: 'active', label: 'Current window' }, { mark: 'found', label: 'Verified match' }, { mark: 'compare', label: 'Collision exposed' }],
  },
  code: {
    pseudo: `hp ← hash(P); hw ← hash(T[0..m−1])                   //@init
for s ← 0 to n − m do
  if hw ≠ hp then skip this window                    //@skip
  else if T[s..s+m−1] = P then report s               //@verify-match
  else spurious hit (collision)                       //@spurious
  hw ← ((hw − T[s]·b^(m−1)) · b + T[s+m]) mod q        //@roll
return the reported shifts                           //@done`,
    python: `B, Q = 256, 101


def rabin_karp(text, pattern):
    n, m = len(text), len(pattern)
    h = pow(B, m - 1, Q)
    hp = hw = 0
    for k in range(m):
        hp = (hp * B + ord(pattern[k])) % Q
        hw = (hw * B + ord(text[k])) % Q               #@init
    matches = []
    for s in range(n - m + 1):
        if hw != hp:
            pass                                       #@skip
        elif text[s:s + m] == pattern:
            matches.append(s)                          #@verify-match
        else:
            pass  # spurious hit                       #@spurious
        if s + m < n:
            hw = ((hw - ord(text[s]) * h) * B + ord(text[s + m])) % Q   #@roll
    return matches                                     #@done


print(rabin_karp("abracadabra", "cad"), rabin_karp("xjuab", "ab"))`,
    cpp: `#include <iostream>
#include <string>
#include <vector>
using namespace std;

const long long B = 256, Q = 101;

vector<int> rabinKarp(const string& text, const string& pattern) {
    int n = text.size(), m = pattern.size();
    long long h = 1, hp = 0, hw = 0;
    for (int k = 0; k < m - 1; k++) h = h * B % Q;
    for (int k = 0; k < m; k++) { hp = (hp * B + pattern[k]) % Q; hw = (hw * B + text[k]) % Q; }   //@init
    vector<int> matches;
    for (int s = 0; s + m <= n; s++) {
        if (hw != hp) { /* skip */ }                                              //@skip
        else if (text.compare(s, m, pattern) == 0) matches.push_back(s);          //@verify-match
        else { /* spurious hit */ }                                               //@spurious
        if (s + m < n) hw = ((hw - text[s] * h % Q + Q) * B + text[s + m]) % Q;   //@roll
    }
    return matches;                                                               //@done
}

int main() {
    for (int s : rabinKarp("abracadabra", "cad")) cout << s << " ";
    cout << "| ";
    for (int s : rabinKarp("xjuab", "ab")) cout << s << " ";
    cout << endl;
}`,
    java: `import java.util.*;

public class RabinKarp {
    static final long B = 256, Q = 101;

    static List<Integer> rabinKarp(String text, String pattern) {
        int n = text.length(), m = pattern.length();
        long h = 1, hp = 0, hw = 0;
        for (int k = 0; k < m - 1; k++) h = h * B % Q;
        for (int k = 0; k < m; k++) { hp = (hp * B + pattern.charAt(k)) % Q; hw = (hw * B + text.charAt(k)) % Q; }   //@init
        List<Integer> matches = new ArrayList<>();
        for (int s = 0; s + m <= n; s++) {
            if (hw != hp) { /* skip */ }                                              //@skip
            else if (text.startsWith(pattern, s)) matches.add(s);                    //@verify-match
            else { /* spurious hit */ }                                               //@spurious
            if (s + m < n) hw = ((hw - text.charAt(s) * h % Q + Q) * B + text.charAt(s + m)) % Q;   //@roll
        }
        return matches;                                                               //@done
    }

    public static void main(String[] args) {
        System.out.println(rabinKarp("abracadabra", "cad") + " " + rabinKarp("xjuab", "ab"));
    }
}`,
  },
  lineNotes: {
    init: 'Hash the pattern and the first window once: O(m).',
    skip: 'Different hashes prove the window is different: no character comparisons.',
    'verify-match': 'Equal hashes, and the characters confirm it: a real match.',
    spurious: 'Equal hashes but different strings: a collision, caught by checking.',
    roll: 'Slide the window: drop one character, add one, in O(1).',
    done: 'Every window was checked by its hash.',
  },
  predict: { misconceptions: rkMisconceptions },
  practice: (rng) => [
    { id: 'rk-mcq-1', type: 'mcq', prompt: 'Two windows have equal hashes. What can you conclude?', options: ['They are equal', 'They are probably equal; compare the characters to be sure', 'They are different', 'Nothing at all'], answer: 1, explanation: 'Different strings can collide modulo q. Different hashes, on the other hand, prove the strings differ.', hint: 'Which direction is certain?' },
    { id: 'rk-mcq-2', type: 'mcq', prompt: 'How long does rolling the hash to the next window take?', options: ['O(1)', 'O(m)', 'O(log n)', 'O(n)'], answer: 0, explanation: 'Remove one character, multiply by the base, add one character.', hint: 'How many characters change?' },
    { id: 'rk-mcq-3', type: 'mcq', prompt: 'With base 256 and modulus 101, where does searching "xjuab" for the pattern "ab" give a spurious hit?', options: ['Nowhere', 'At shift 1 ("ju")', 'At shift 2 ("ua")', 'At shift 3 ("ab")'], answer: 1, explanation: '"ju" and "ab" both hash to 84: 106·256 + 117 ≡ 97·256 + 98 (mod 101). Shift 3 is a real match, not a spurious one.', hint: 'Run the spurious-hit preset.', check: () => traceRabinKarp('xjuab', 'ab').filter((s) => s.line === 'spurious').map((s) => s.vars.s).join() === '1' },
    traceState({
      id: 'rk-trace-1', trace: (i) => traceRabinKarp(i.text, i.pattern), input: { text: 'abracadabra', pattern: 'abra' }, rng,
      randomInput: (r) => randomPair(r),
      pick: (s) => s.at(-1), select: (s) => s.vars.matches,
      prompt: (i) => `Rabin–Karp searches for "${i.pattern}" in "${i.text}". Type every index where it reports a (verified) match.`,
      explanation: (i) => `${traceRabinKarp(i.text, i.pattern).at(-1).vars.matches.join(', ')}.`,
      hint: 'Spurious hits are not reported; overlapping matches are.',
    }),
    predictNext({
      id: 'rk-next-1', trace: (i) => traceRabinKarp(i.text, i.pattern), input: { text: 'xjuabju', pattern: 'ab' }, rng,
      randomInput: (r) => randomPair(r),
      inputLabel: (i) => `text "${i.text}", pattern "${i.pattern}", base ${RK_BASE}, modulus ${RK_MOD}`,
      pickIndex: pickAfter(['roll', 'spurious'], 2),
      misconceptions: rkMisconceptions,
    }),
    { id: 'rk-err-1', type: 'find-error', prompt: 'This Rabin–Karp sometimes reports matches that are not there. Which line is wrong?', code: `for s in range(n - m + 1):
    if hw == hp:
        matches.append(s)
    if s + m < n:
        hw = ((hw - ord(text[s]) * h) * B + ord(text[s + m])) % Q`, options: ['for s in range(n - m + 1):', 'if hw == hp:  matches.append(s)  (no character check)', 'if s + m < n:', 'hw = ((hw - ord(text[s]) * h) * B + ord(text[s + m])) % Q'], answer: 1, explanation: 'Equal hashes can be a collision; compare text[s:s+m] with the pattern before reporting.', hint: 'Run the "A spurious hit" preset.' },
  ],
};

// ── Z-algorithm ─────────────────────────────────────────────────────────────
function zMisconceptions({ next }) {
  const { i, z } = next.vars;
  const out = [];
  if (next.line === 'reuse') out.push(`i = ${i} is outside any known match: compare from scratch. Z[${i}] = ${z}.`);
  if (next.line === 'extend' || next.line === 'reuse') out.push(next.message.replace(`Z[${i}] = ${z}`, `Z[${i}] = ${z + 1}`));
  return out.filter((m) => m !== next.message);
}

export const zAlgorithm = {
  topicId: 'string-algorithms',
  subtopicId: 'z-algorithm',
  title: 'Z-Algorithm',
  summary: 'For every position, how long a prefix of the string starts there — in linear time, by reusing the rightmost match found so far.',
  content: {
    introduction: `The **Z-array** of a string S gives, for every position i, **Z[i]** = the length of the longest substring starting at i that equals a **prefix** of S. For "aabxaab": Z = [0, 1, 0, 0, 3, 1, 0].

To find a pattern P in a text T, build **S = P + "$" + T** (with a separator that occurs in neither). Every position where **Z[i] = |P|** is an occurrence.

Computing Z naively is O(n²). The **Z-algorithm** keeps the **box [l, r)**: the rightmost segment known to match the prefix. For a position i inside the box, the part S[i..r) is a copy of S[i−l..r−l), so at least **min(r − i, Z[i − l])** characters match **for free**; only beyond the box are new comparisons needed, and they push r forward. Since r only increases, the total work is **O(n)**.`,
    motivation: 'The Z-array is a compact, easy-to-code alternative to KMP’s prefix function, and it answers many string questions directly: occurrences, periods, the number of distinct substrings and more.',
    ...shared,
    concepts: ['Z[i]: longest prefix match starting at i', 'Pattern + separator + text', 'The Z-box [l, r)', 'Reusing earlier Z values inside the box', 'Amortised O(n): r only moves right', 'Relation to the prefix function'],
    howItWorks: ['Form S = P + "$" + T.', 'For i = 1 … |S| − 1: if i is inside the box, start with k = min(r − i, Z[i − l]); otherwise k = 0.', 'Extend k while S[k] = S[i + k]; set Z[i] = k and move the box to [i, i + k) if it reaches further right.', 'Report i − |P| − 1 wherever Z[i] = |P|.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n + m)', note: 'Each successful comparison moves r right.' },
        { label: 'Space', value: 'O(n + m)', note: 'The Z-array of the combined string.' },
        { label: 'Naive Z', value: 'O((n + m)²)', note: 'Comparing from scratch at every position.' },
      ],
      properties: ['Linear time', 'Deterministic', 'Needs a separator character'],
    },
    advantages: ['Short and easy to remember', 'Linear time guaranteed', 'Directly gives many other string properties'],
    limitations: ['Uses O(n + m) memory for the combined string', 'Needs a separator that does not occur in the input', 'Not a streaming algorithm (needs the whole text)'],
    mistakes: [
      { mistake: 'Forgetting the separator between P and T.', fix: 'Without it, a match could run from the pattern into the text and Z could exceed |P|.' },
      { mistake: 'Starting every Z[i] from 0.', fix: 'That is the naive O(n²) method; reuse min(r − i, Z[i − l]) inside the box.' },
      { mistake: 'Not updating the box after extending.', fix: 'Move l and r whenever i + Z[i] goes beyond r.' },
    ],
  },
  visual: {
    fields, validate,
    defaults: { text: 'baabaabaab', pattern: 'aab' },
    presets: [
      { label: '"aab" in "baabaabaab"', input: { text: 'baabaabaab', pattern: 'aab' } },
      { label: 'Long reuse: "aaa" in "aaaaaa"', input: { text: 'aaaaaa', pattern: 'aaa' } },
      { label: 'Textbook Z of "aabxaab" (pattern "aab")', input: { text: 'xaab', pattern: 'aab' } },
      { label: 'Not present', input: { text: 'abcabc', pattern: 'cba' } },
    ],
    random: () => randomPair(Math.random),
    trace: ({ text, pattern }) => traceZ(text, pattern),
    View: StringView,
    legend: [{ mark: 'found', label: 'Characters matching the prefix' }, { mark: 'compare', label: 'Z = 0 here' }],
  },
  code: {
    pseudo: `S ← P + "$" + T; Z[0] ← 0; l ← r ← 0                //@init
for i ← 1 to |S| − 1 do
  if i < r then k ← min(r − i, Z[i − l])             //@reuse
  else k ← 0                                         //@extend
  while i + k < |S| and S[k] = S[i + k] do k ← k + 1
  Z[i] ← k; if i + k > r then l ← i; r ← i + k
report i − |P| − 1 wherever Z[i] = |P|               //@done`,
    python: `def z_array(s):
    n = len(s)
    z = [0] * n
    l = r = 0
    for i in range(1, n):
        if i < r:
            k = min(r - i, z[i - l])                   #@reuse
        else:
            k = 0                                      #@extend
        while i + k < n and s[k] == s[i + k]:
            k += 1
        z[i] = k
        if i + k > r:
            l, r = i, i + k
    return z


def z_search(text, pattern):
    z = z_array(pattern + "$" + text)                  #@init
    m = len(pattern)
    return [i - m - 1 for i in range(m + 1, len(z)) if z[i] == m]   #@done


print(z_array("aabxaab"), z_search("baabaabaab", "aab"))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <string>
#include <vector>
using namespace std;

vector<int> zArray(const string& s) {
    int n = s.size();
    vector<int> z(n, 0);
    for (int i = 1, l = 0, r = 0; i < n; i++) {
        int k;
        if (i < r) k = min(r - i, z[i - l]);                          //@reuse
        else k = 0;                                                   //@extend
        while (i + k < n && s[k] == s[i + k]) k++;
        z[i] = k;
        if (i + k > r) { l = i; r = i + k; }
    }
    return z;
}

int main() {
    string pattern = "aab", text = "baabaabaab";
    vector<int> z = zArray(pattern + "$" + text);                     //@init
    for (int x : zArray("aabxaab")) cout << x << " ";
    cout << "| ";
    for (int i = pattern.size() + 1; i < (int)z.size(); i++)
        if (z[i] == (int)pattern.size()) cout << i - pattern.size() - 1 << " ";   //@done
    cout << endl;
}`,
    java: `import java.util.*;

public class ZAlgorithm {
    static int[] zArray(String s) {
        int n = s.length();
        int[] z = new int[n];
        for (int i = 1, l = 0, r = 0; i < n; i++) {
            int k;
            if (i < r) k = Math.min(r - i, z[i - l]);                    //@reuse
            else k = 0;                                                   //@extend
            while (i + k < n && s.charAt(k) == s.charAt(i + k)) k++;
            z[i] = k;
            if (i + k > r) { l = i; r = i + k; }
        }
        return z;
    }

    public static void main(String[] args) {
        String pattern = "aab", text = "baabaabaab";
        int[] z = zArray(pattern + "$" + text);                           //@init
        List<Integer> matches = new ArrayList<>();
        for (int i = pattern.length() + 1; i < z.length; i++) if (z[i] == pattern.length()) matches.add(i - pattern.length() - 1);   //@done
        System.out.println(Arrays.toString(zArray("aabxaab")) + " " + matches);
    }
}`,
  },
  lineNotes: {
    init: 'Glue the pattern, a separator and the text together.',
    reuse: 'Inside the box this position mirrors an earlier one: start from what is already known.',
    extend: 'Outside the box nothing is known yet: compare from the first character.',
    done: 'Positions where Z equals the pattern length are the occurrences.',
  },
  predict: { misconceptions: zMisconceptions },
  practice: (rng) => [
    { id: 'z-mcq-1', type: 'mcq', prompt: 'What is the Z-array of "aabxaab"?', options: ['[0, 1, 0, 0, 3, 1, 0]', '[0, 1, 0, 0, 2, 1, 0]', '[7, 1, 0, 0, 3, 1, 0]', '[0, 0, 1, 0, 3, 0, 0]'], answer: 0, explanation: 'Z[4] = 3 because "aab" at index 4 equals the prefix "aab". (Z[0] is defined as 0 here.)', hint: 'At each position, how many characters match the start?' },
    { id: 'z-mcq-2', type: 'mcq', prompt: 'Why is a separator ($) placed between the pattern and the text?', options: ['To mark the end of the text', 'So that no match can run from the pattern into the text, keeping Z ≤ |P|', 'It speeds up the comparisons', 'It is required by the hash function'], answer: 1, explanation: 'Z[i] = |P| should mean exactly "the pattern occurs here".', hint: 'What could Z measure without it?' },
    { id: 'z-mcq-3', type: 'mcq', prompt: 'Where does "aab" occur in "baabaabaab"?', options: ['1 and 4', '1, 4 and 7', '0, 3 and 6', '4 and 7'], answer: 1, explanation: 'Z reaches 3 at three positions of "aab$baabaabaab".', hint: 'Run the default example.', check: () => traceZ('baabaabaab', 'aab').at(-1).vars.matches.join() === '1,4,7' },
    traceState({
      id: 'z-trace-1', trace: (i) => traceZ('', i.s), input: { s: 'aabaab' }, rng,   // S = s + "$": its first |s| Z values are the Z-array of s
      randomInput: (r) => ({ s: randStr(r, 'ab', 6) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.z.slice(0, -1),
      prompt: (i) => `Type the Z-array of "${i.s}" (use 0 for Z[0]).`,
      explanation: (i) => `Z[i] counts how many characters from i match the start of "${i.s}".`,
      hint: 'At each position count matching characters against the beginning.',
    }),
    predictNext({
      id: 'z-next-1', trace: (i) => traceZ(i.text, i.pattern), input: { text: 'aaaaaa', pattern: 'aaa' }, rng,
      randomInput: (r) => randomPair(r),
      inputLabel: (i) => `text "${i.text}", pattern "${i.pattern}" (S = "${i.pattern}$${i.text}")`,
      pickIndex: pickAfter(['reuse', 'extend'], 2),
      misconceptions: zMisconceptions,
    }),
    { id: 'z-err-1', type: 'find-error', prompt: 'This Z-array is correct but takes O(n²) on "aaaa…a". Which line is the problem?', code: `for i in range(1, n):
    k = 0
    while i + k < n and s[k] == s[i + k]:
        k += 1
    z[i] = k`, options: ['for i in range(1, n):', 'k = 0  (always starting from scratch)', 'while i + k < n and s[k] == s[i + k]:', 'z[i] = k'], answer: 1, explanation: 'Inside the box start from min(r − i, z[i − l]) instead of 0.', hint: 'What does the Z-box let you skip?' },
  ],
};

export default [naiveMatching, kmp, rabinKarp, zAlgorithm];
