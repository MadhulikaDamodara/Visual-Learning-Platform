import { tracePalindrome, traceFrequency } from '../algorithms/strings';
import { StringView } from '../engine/views/StructureViews';
import { selectField, textField } from '../engine/fields';
import { pickOne, predictNext, randInt, shuffled, traceState } from '../practice/generators';

const unique = (steps, k) => steps.filter((s) => s.message === steps[k].message).length === 1;
const nextIs = (lines) => (steps, rng) => {
  const idx = steps.map((s, k) => (k > 0 && lines.includes(steps[k + 1]?.line) && unique(steps, k) ? k : -1)).filter((k) => k > 0);
  return idx.length ? pickOne(rng, idx) : -1;
};
const word = (rng, n, letters = 'abcdr') => Array.from({ length: n }, () => letters[randInt(rng, 0, letters.length - 1)]).join('');
/** A palindrome of length n, optionally with one character changed. */
function nearPalindrome(rng, n, broken) {
  const half = word(rng, Math.ceil(n / 2), 'abcdelr');
  const s = [...half, ...[...half].reverse().slice(n % 2)];
  if (broken) {
    const i = randInt(rng, 0, Math.floor(n / 2) - 1);
    s[i] = s[i] === 'x' ? 'y' : 'x';
  }
  return s.join('');
}

// ── Practice helpers: palindrome ────────────────────────────────────────────
function palindromeMisconceptions({ cur, next, input }) {
  const s = [...input.text];
  const { i, j } = next.vars;
  const cmp = (a, b) => (s[a] === s[b]
    ? `Compare s[${a}] = '${s[a]}' and s[${b}] = '${s[b]}': equal → move both pointers inward.`
    : `s[${a}] = '${s[a]}' ≠ s[${b}] = '${s[b]}' → NOT a palindrome. Stop at the first mismatch.`);
  const out = [];
  if (next.line === 'compare' || next.line === 'mismatch') {
    if (j - 1 > i) out.push(cmp(i, j - 1)); // moves only one pointer
    if (i + 1 < j) out.push(cmp(i + 1, j));
    out.push(`i = ${i} ≥ j = ${j}: the pointers met without a mismatch → "${input.text}" IS a palindrome (${cur.counters.comparisons} comparison${cur.counters.comparisons === 1 ? '' : 's'} for ${s.length} characters).`); // stops too early
    out.push(next.line === 'compare' ? `s[${i}] = '${s[i]}' ≠ s[${j}] = '${s[j]}' → NOT a palindrome. Stop at the first mismatch.` : `Compare s[${i}] = '${s[i]}' and s[${j}] = '${s[j]}': equal → move both pointers inward.`); // misreads the comparison (least plausible, so last)
  } else if (next.line === 'done') {
    if (i < s.length && j >= 0) out.push(cmp(i, j)); // compares the middle character with itself / keeps going
    if (i - 1 >= 0 && j + 1 < s.length) out.push(cmp(j + 1, i - 1));
    out.push(`s[${i}] = '${s[i] ?? ''}' ≠ s[${j}] = '${s[j] ?? ''}' → NOT a palindrome. Stop at the first mismatch.`);
  }
  return out;
}

// ── Practice helpers: anagrams ──────────────────────────────────────────────
function anagramMisconceptions({ cur, next, input }) {
  const counts = cur.state.counts;
  const out = [];
  const { i, ch } = next.vars;
  const n = (c) => counts[c] ?? 0;
  if (next.line === 'count') {
    out.push(`First word, position ${i}: '${ch}' → count['${ch}'] = 1.`); // resets instead of incrementing
    out.push(`First word, position ${i}: '${ch}' → count['${ch}'] = ${n(ch) + 2}.`);
  } else if (next.line === 'uncount' || next.line === 'mismatch') {
    out.push(`Second word, position ${i}: '${ch}' → count['${ch}'] = ${n(ch) + 1}.`); // counts the second word up as well
    if (next.line === 'uncount') out.push(`Second word, position ${i}: '${ch}', but count['${ch}'] is ${n(ch)} — the second word has more '${ch}'s than the first → not anagrams.`);
    else out.push(`Second word, position ${i}: '${ch}' → count['${ch}'] = -1.`);
    out.push(`Every count is back to 0 → "${input.a}" and "${input.b}" ARE anagrams. ${2 * input.a.length} characters read — O(n), with one counter per distinct character.`); // decides before reading everything
  } else if (next.line === 'result') {
    const left = Object.keys(counts).find((c) => counts[c] > 0) ?? input.a[0];
    out.push(`Second word, position ${input.b.length - 1}: '${input.b.at(-1)}', but count['${input.b.at(-1)}'] is 0 — the second word has more '${input.b.at(-1)}'s than the first → not anagrams.`);
    out.push(`Second word, position ${input.b.length - 1}: '${left}' → count['${left}'] = 1.`);
  }
  return out;
}

// ═════════════════════════════════════════════════════════════════════════════
export const palindrome = {
  topicId: 'strings',
  subtopicId: 'palindrome',
  title: 'Palindrome (Two Pointers)',
  summary: 'Check whether a string reads the same backwards by comparing characters from both ends inward.',
  content: {
    introduction: `A **palindrome** reads the same forwards and backwards: "racecar", "level", "abba". The **two-pointer** check puts one index **i** at the start and one index **j** at the end, compares s[i] with s[j], and moves both inward. The first mismatch proves the string is not a palindrome; if the pointers meet, it is.

For sentences such as "Never odd or even" we usually **clean** the input: ignore case and skip anything that is not a letter or a digit. The visualizer can do both.`,
    motivation: 'Two pointers moving towards each other is one of the most reused techniques on arrays and strings (reversing, pair sums in sorted arrays, partitioning). Palindrome checking is the simplest place to learn it, and it uses only O(1) extra memory.',
    realWorld: ['Validating input such as palindromic dates or IDs', 'DNA sequence analysis (reverse-complement palindromes)', 'Text-processing puzzles and interview questions', 'A building block of "longest palindromic substring" algorithms'],
    concepts: ['Two pointers moving inward', 'Early exit at the first mismatch', 'Cleaning: case folding and skipping non-alphanumerics', 'Only ⌊n/2⌋ comparisons are needed', 'O(1) extra space versus O(n) for "reverse and compare"'],
    howItWorks: [
      'Set i = 0 and j = n − 1.',
      'While i < j: if cleaning, skip characters that are not letters or digits.',
      'If s[i] and s[j] differ (ignoring case when cleaning), stop: not a palindrome.',
      'Otherwise move both pointers inward (i + 1, j − 1).',
      'When i ≥ j every pair matched, so the string is a palindrome. The middle character of an odd-length string needs no comparison.',
    ],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n)', note: 'At most ⌊n/2⌋ comparisons (plus skipped characters when cleaning).' },
        { label: 'Best case', value: 'O(1)', note: 'The first and last characters already differ.' },
        { label: 'Extra space', value: 'O(1)', note: 'Two indices. "s == reverse(s)" also works but needs O(n) memory for the copy.' },
      ],
      properties: ['Two pointers', 'Early exit', 'In-place'],
    },
    advantages: ['O(n) time and O(1) extra space', 'Stops at the first mismatch', 'The same pattern solves many array and string problems'],
    limitations: ['Only answers yes/no; finding the longest palindromic substring needs other algorithms (expand around centre, Manacher)', 'Unicode needs care: some "characters" span several code points'],
    mistakes: [
      { mistake: 'Starting j at n instead of n − 1.', fix: 'The last valid index is n − 1; s[n] is out of range.' },
      { mistake: 'Comparing the middle character with itself or looping while i ≤ j unnecessarily.', fix: 'Loop while i < j; the middle character of an odd-length string always matches itself.' },
      { mistake: 'Forgetting to clean the input for sentences.', fix: '"Race car" is only a palindrome if spaces are skipped and case is ignored — decide which version the problem asks for.' },
    ],
  },
  visual: {
    fields: [
      textField('text', 'Text', { maxLength: 24 }, 'Up to 24 characters'),
      selectField('mode', 'Compare', [{ value: 'exact', label: 'Every character exactly' }, { value: 'clean', label: 'Letters and digits only, ignoring case' }]),
    ],
    defaults: { text: 'racecar', mode: 'exact' },
    presets: [
      { label: '"racecar" (odd length)', input: { text: 'racecar', mode: 'exact' } },
      { label: '"abba" (even length)', input: { text: 'abba', mode: 'exact' } },
      { label: '"abca" (mismatch)', input: { text: 'abca', mode: 'exact' } },
      { label: '"Never odd or even" (cleaned)', input: { text: 'Never odd or even', mode: 'clean' } },
      { label: '"Never odd or even" (exact)', input: { text: 'Never odd or even', mode: 'exact' } },
    ],
    random: () => ({ text: nearPalindrome(Math.random, 5 + Math.floor(Math.random() * 4), Math.random() < 0.5), mode: 'exact' }),
    trace: ({ text, mode }) => tracePalindrome(text, mode),
    View: StringView,
    legend: [{ mark: 'found', label: 'Matching pair' }, { mark: 'sorted', label: 'Already checked' }, { mark: 'eliminated', label: 'Skipped' }, { mark: 'error', label: 'Mismatch' }],
  },
  code: {
    pseudo: `function isPalindrome(s)
  i ← 0; j ← length(s) − 1
  while i < j do
    if cleaning and s[i] is not a letter/digit then i ← i + 1; continue   //@skip
    if cleaning and s[j] is not a letter/digit then j ← j − 1; continue   //@skip
    if s[i] ≠ s[j] then                       //@compare
      return false                            //@mismatch
    i ← i + 1; j ← j − 1
  return true                                 //@done`,
    python: `def is_palindrome(s, clean=False):
    i, j = 0, len(s) - 1
    while i < j:
        if clean and not s[i].isalnum():      #@skip
            i += 1
            continue
        if clean and not s[j].isalnum():      #@skip
            j -= 1
            continue
        a, b = (s[i].lower(), s[j].lower()) if clean else (s[i], s[j])
        if a != b:                            #@compare
            return False                      #@mismatch
        i += 1
        j -= 1
    return True                               #@done


print(is_palindrome("racecar"), is_palindrome("abca"))
print(is_palindrome("Never odd or even"), is_palindrome("Never odd or even", clean=True))`,
    cpp: `#include <cctype>
#include <iostream>
#include <string>
using namespace std;

bool isPalindrome(const string& s, bool clean = false) {
    int i = 0, j = (int)s.size() - 1;
    while (i < j) {
        if (clean && !isalnum((unsigned char)s[i])) { i++; continue; }   //@skip
        if (clean && !isalnum((unsigned char)s[j])) { j--; continue; }   //@skip
        char a = clean ? tolower((unsigned char)s[i]) : s[i];
        char b = clean ? tolower((unsigned char)s[j]) : s[j];
        if (a != b)                                                      //@compare
            return false;                                                //@mismatch
        i++;
        j--;
    }
    return true;                                                         //@done
}

int main() {
    cout << isPalindrome("racecar") << " " << isPalindrome("abca") << "\\n";
    cout << isPalindrome("Never odd or even") << " " << isPalindrome("Never odd or even", true) << "\\n";
    return 0;
}`,
    java: `public class Palindrome {
    static boolean isPalindrome(String s, boolean clean) {
        int i = 0, j = s.length() - 1;
        while (i < j) {
            if (clean && !Character.isLetterOrDigit(s.charAt(i))) { i++; continue; }   //@skip
            if (clean && !Character.isLetterOrDigit(s.charAt(j))) { j--; continue; }   //@skip
            char a = clean ? Character.toLowerCase(s.charAt(i)) : s.charAt(i);
            char b = clean ? Character.toLowerCase(s.charAt(j)) : s.charAt(j);
            if (a != b)                                                                //@compare
                return false;                                                          //@mismatch
            i++;
            j--;
        }
        return true;                                                                   //@done
    }

    public static void main(String[] args) {
        System.out.println(isPalindrome("racecar", false) + " " + isPalindrome("abca", false));
        System.out.println(isPalindrome("Never odd or even", false) + " " + isPalindrome("Never odd or even", true));
    }
}`,
  },
  lineNotes: {
    skip: 'When cleaning, characters that are not letters or digits do not count: move that pointer past them.',
    compare: 'Compare the characters at both pointers. Equal → move both inward; different → the answer is already known.',
    mismatch: 'One mismatching pair is enough to prove the string is not a palindrome: stop immediately.',
    done: 'The pointers met or crossed and every pair matched, so the string reads the same both ways.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: (ctx) => (ctx.input.mode === 'clean' ? [] : palindromeMisconceptions(ctx)) },
  practice: (rng) => [
    { id: 'pal-mcq-1', type: 'mcq', prompt: 'What is the time complexity of checking if a string is a palindrome using two pointers?', options: ['O(1)', 'O(n)', 'O(n²)', 'O(log n)'], answer: 1, explanation: 'Two pointers start at the ends and meet in the middle — at most n/2 comparisons = O(n). (Carried over from the earlier reading lesson.)', hint: 'How many pairs are compared at most?' },
    { id: 'pal-mcq-2', type: 'mcq', prompt: 'How many comparisons does the two-pointer check make on "racecar" (exact mode)?', options: ['3', '4', '6', '7'], answer: 0, explanation: 'r–r, a–a, c–c, then i = j = 3 (the middle "e") and the loop stops: ⌊7/2⌋ = 3.', hint: 'The middle character is never compared.', check: (q) => tracePalindrome('racecar').at(-1).counters.comparisons === Number(q.options[q.answer]) },
    { id: 'pal-out-1', type: 'predict-output', prompt: 'Is "Never odd or even" a palindrome?', options: ['Only when we ignore case and skip spaces', 'Yes, character by character', 'No, never', 'Only when we ignore case (spaces still count)'], answer: 0, explanation: 'Exactly as typed, "N" ≠ "n". Lower-cased with spaces removed it is "neveroddoreven", which reads the same backwards.', hint: 'Try both modes in the visualizer.', check: (q) => q.options[q.answer] === 'Only when we ignore case and skip spaces' && tracePalindrome('Never odd or even', 'clean').at(-1).vars.result === true && tracePalindrome('Never odd or even', 'exact').at(-1).vars.result === false && tracePalindrome('never odd or even', 'exact').at(-1).vars.result === false },
    traceState({
      id: 'pal-trace-1', trace: (s) => tracePalindrome(s), input: 'abcdba', rng,
      randomInput: (r) => nearPalindrome(r, randInt(r, 6, 9), true),
      pick: (s) => s.find((x) => x.line === 'mismatch') ?? null, select: (s) => [s.vars.i, s.vars.j],
      prompt: (s) => `Two-pointer check of "${s}" (exact). Type the indices i and j of the first mismatching pair.`,
      explanation: (s) => `Pairs compared: ${tracePalindrome(s).filter((x) => x.line === 'compare' || x.line === 'mismatch').map((x) => `(${x.vars.i}, ${x.vars.j}) '${s[x.vars.i]}' vs '${s[x.vars.j]}'`).join(', ')} — the last pair differs.`,
      hint: 'Pair position 0 with the last position, 1 with the second-to-last, and so on.',
    }),
    predictNext({
      id: 'pal-next-1', trace: (i) => tracePalindrome(i.text), input: { text: 'abcxcba' }, rng,
      randomInput: (r) => ({ text: nearPalindrome(r, randInt(r, 5, 8), r() < 0.5) }),
      inputLabel: (i) => `"${i.text}" (exact)`,
      stateLabel: (cur) => `Pointers after this step: i = ${cur.vars.i}, j = ${cur.vars.j}.`,
      pickIndex: nextIs(['compare', 'mismatch', 'done']),
      misconceptions: palindromeMisconceptions,
    }),
    { id: 'pal-err-1', type: 'find-error', prompt: 'This check crashes with IndexError on every non-empty string. Which line is wrong?', code: `def is_palindrome(s):
    i, j = 0, len(s)
    while i < j:
        if s[i] != s[j]:
            return False
        i += 1
        j -= 1
    return True`, options: ['i, j = 0, len(s)', 'while i < j:', 'if s[i] != s[j]:', 'return True'], answer: 0, explanation: 'The last index is len(s) − 1; s[len(s)] is past the end.', hint: 'What is the index of the last character?' },
  ],
};

// ═════════════════════════════════════════════════════════════════════════════
export const frequencyCounting = {
  topicId: 'strings',
  subtopicId: 'frequency-counting',
  title: 'Frequency Counting and Anagrams',
  summary: 'Count how often each character occurs in one pass — then compare counts to detect anagrams in O(n).',
  content: {
    introduction: `**Frequency counting** walks through a string once and keeps a **map from character to count** (a dictionary, or an array of 26 counters for lowercase letters). Many questions then become easy: the most frequent character, the first character that occurs once, or whether two words are **anagrams** (the same letters rearranged).

For anagrams: if the lengths differ they cannot be anagrams. Otherwise count the letters of the first word **up** and the letters of the second word **down**; the words are anagrams exactly when no count ever goes below zero (then all end at zero).`,
    motivation: 'Counting turns many O(n²) "compare everything with everything" solutions into a single O(n) pass. The same idea powers word-frequency analysis, histograms, duplicate detection and many hashing interview questions.',
    realWorld: ['Word and character statistics in text analysis', 'Detecting anagrams and permutations (e.g. search by letters)', 'Finding duplicates or the first unique item in a stream', 'Frequency analysis in classical cryptography', 'Histograms in data processing'],
    concepts: ['Map from key to count', 'One pass: O(n) time', 'Fixed alphabet → O(1) extra space (26 counters)', 'Count up / count down for anagrams', 'Early exit on a length mismatch or a negative count'],
    howItWorks: [
      'Frequencies: for each character c, set count[c] = count[c] + 1 (starting from 0).',
      'Anagrams: if the lengths differ, answer "no" immediately.',
      'Count every character of the first word up.',
      'For each character of the second word: if its count is already 0 the answer is "no"; otherwise decrease it.',
      'If the loop finishes, every count is back to 0: the words are anagrams.',
    ],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n)', note: 'One pass per string; each map update is O(1) on average.' },
        { label: 'Extra space', value: 'O(k)', note: 'One counter per distinct character (O(1) for a fixed alphabet).' },
        { label: 'Sorting alternative', value: 'O(n log n)', note: 'Sort both words and compare — simpler but slower.' },
      ],
      properties: ['Single pass', 'Hash map or counting array', 'Order-independent'],
    },
    advantages: ['Linear time', 'Tiny memory for a fixed alphabet', 'Answers many questions from one table'],
    limitations: ['Loses the order of characters (only counts are kept)', 'For huge alphabets (Unicode) a hash map is needed instead of an array', 'Case and spaces must be normalised first if the problem ignores them'],
    mistakes: [
      { mistake: 'Comparing only the SET of letters.', fix: '"aab" and "abb" use the same letters but different counts. Compare counts, not sets.' },
      { mistake: 'Forgetting the length check.', fix: 'It is an O(1) early exit, and without it the count-down method can miss extra letters in the first word.' },
      { mistake: 'Reading a missing key from the map.', fix: 'Use a default of 0 (count.get(c, 0)) instead of count[c] for characters not seen yet.' },
    ],
  },
  visual: {
    fields: [
      selectField('mode', 'Task', [{ value: 'count', label: 'Count the characters of one text' }, { value: 'anagram', label: 'Are the two words anagrams?' }]),
      textField('a', 'Text / first word', { maxLength: 16 }, 'Up to 16 characters'),
      textField('b', 'Second word (anagram task)', { maxLength: 16, minLength: 0 }, 'Used only by the anagram task'),
    ],
    defaults: { mode: 'anagram', a: 'listen', b: 'silent' },
    presets: [
      { label: 'listen / silent (anagrams)', input: { mode: 'anagram', a: 'listen', b: 'silent' } },
      { label: 'aab / abb (same letters, different counts)', input: { mode: 'anagram', a: 'aab', b: 'abb' } },
      { label: 'apple / ape (different lengths)', input: { mode: 'anagram', a: 'apple', b: 'ape' } },
      { label: 'Count "mississippi"', input: { mode: 'count', a: 'mississippi', b: '' } },
      { label: 'Count "swiss" (first unique letter)', input: { mode: 'count', a: 'swiss', b: '' } },
    ],
    random: () => { const a = word(Math.random, 6); const b = shuffled(Math.random, [...a]); if (Math.random() < 0.5) b[0] = 'z'; return { mode: 'anagram', a, b: b.join('') }; },
    trace: ({ mode, a, b }) => traceFrequency(a, b, mode),
    View: StringView,
    legend: [{ mark: 'active', label: 'Character being counted' }, { mark: 'error', label: 'Count would go below 0' }],
  },
  code: {
    pseudo: `function frequencies(s)
  count ← empty map (missing keys are 0)
  for each character c in s do count[c] ← count[c] + 1   //@count
  return count                                          //@result

function isAnagram(a, b)
  if length(a) ≠ length(b) then return false            //@length
  for each c in a do count[c] ← count[c] + 1            //@count
  for each c in b do
    if count[c] = 0 then return false                   //@mismatch
    count[c] ← count[c] − 1                             //@uncount
  return true                                           //@result`,
    python: `def frequencies(s):
    count = {}
    for c in s:
        count[c] = count.get(c, 0) + 1          #@count
    return count                                #@result


def is_anagram(a, b):
    if len(a) != len(b):                        #@length
        return False
    count = {}
    for c in a:
        count[c] = count.get(c, 0) + 1          #@count
    for c in b:
        if count.get(c, 0) == 0:                #@mismatch
            return False
        count[c] -= 1                           #@uncount
    return True                                 #@result


print(frequencies("mississippi"))
print(is_anagram("listen", "silent"), is_anagram("aab", "abb"), is_anagram("apple", "ape"))`,
    cpp: `#include <iostream>
#include <map>
#include <string>
using namespace std;

map<char, int> frequencies(const string& s) {
    map<char, int> count;
    for (char c : s) count[c]++;                 //@count
    return count;                                //@result
}

bool isAnagram(const string& a, const string& b) {
    if (a.size() != b.size()) return false;      //@length
    map<char, int> count;
    for (char c : a) count[c]++;                 //@count
    for (char c : b) {
        if (count[c] == 0) return false;         //@mismatch
        count[c]--;                              //@uncount
    }
    return true;                                 //@result
}

int main() {
    for (auto& [c, n] : frequencies("mississippi")) cout << c << "=" << n << " ";
    cout << "\\n" << boolalpha << isAnagram("listen", "silent") << " " << isAnagram("aab", "abb") << " " << isAnagram("apple", "ape") << "\\n";
    return 0;
}`,
    java: `import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;

public class FrequencyCounting {
    static Map<Character, Integer> frequencies(String s) {
        Map<Character, Integer> count = new TreeMap<>();
        for (char c : s.toCharArray()) count.merge(c, 1, Integer::sum);   //@count
        return count;                                                      //@result
    }

    static boolean isAnagram(String a, String b) {
        if (a.length() != b.length()) return false;                        //@length
        Map<Character, Integer> count = new HashMap<>();
        for (char c : a.toCharArray()) count.merge(c, 1, Integer::sum);    //@count
        for (char c : b.toCharArray()) {
            if (count.getOrDefault(c, 0) == 0) return false;               //@mismatch
            count.merge(c, -1, Integer::sum);                              //@uncount
        }
        return true;                                                       //@result
    }

    public static void main(String[] args) {
        System.out.println(frequencies("mississippi"));
        System.out.println(isAnagram("listen", "silent") + " " + isAnagram("aab", "abb") + " " + isAnagram("apple", "ape"));
    }
}`,
  },
  lineNotes: {
    count: 'Add one to this character\'s counter (a missing character counts as 0).',
    result: 'All characters have been processed: read the answer from the counts.',
    length: 'Anagrams must have the same length — a free O(1) early exit.',
    mismatch: 'The second word needs another copy of this character, but the first word has none left: not anagrams.',
    uncount: 'Match one copy of this character against the first word by counting it down.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: (ctx) => (ctx.input.mode === 'count' ? [] : anagramMisconceptions(ctx)) },
  practice: (rng) => [
    { id: 'freq-mcq-1', type: 'mcq', prompt: 'How do you check if two strings are anagrams in O(n)?', options: ['Sort both — O(n log n)', 'Nested loops — O(n²)', 'Count the characters of each — O(n)', 'Compare lengths — O(1)'], answer: 2, explanation: 'Count character frequencies of both strings; they are anagrams exactly when all counts match. O(n) time, O(1) space for a fixed alphabet. (Carried over from the earlier reading lesson.)', hint: 'Which method looks at each character only once?' },
    { id: 'freq-mcq-2', type: 'mcq', prompt: 'Counting only lowercase English letters, how much extra memory does frequency counting need for a string of length n?', options: ['O(1) — 26 counters, whatever n is', 'O(n)', 'O(n²)', 'O(log n)'], answer: 0, explanation: 'The number of counters depends on the alphabet, not on the length of the string.', hint: 'How many different counters can there be?' },
    { id: 'freq-out-1', type: 'predict-output', prompt: 'How many times does the most frequent letter occur in "mississippi"?', options: ['2', '3', '4', '5'], answer: 2, explanation: '"i" and "s" both occur 4 times (m: 1, p: 2).', hint: 'Count i, s and p.', check: (q) => Math.max(...Object.values(traceFrequency('mississippi').at(-1).state.counts)) === Number(q.options[q.answer]) },
    traceState({
      id: 'freq-trace-1', trace: (s) => traceFrequency(s), input: 'abracad', rng,
      randomInput: (r) => word(r, 8, 'abcde'),
      pick: (s) => s.at(-1), select: (s) => Object.entries(s.state.counts).sort(([x], [y]) => (x < y ? -1 : 1)).map(([, n]) => n),
      prompt: (s) => `Count the letters of "${s}". Type the counts of the letters that occur, in alphabetical order of the letters.`,
      explanation: (s) => Object.entries(traceFrequency(s).at(-1).state.counts).sort(([x], [y]) => (x < y ? -1 : 1)).map(([c, n]) => `${c}: ${n}`).join(', ') + '.',
      hint: 'Make a tally for each letter, then list the tallies from a to z (skip letters that do not occur).',
    }),
    predictNext({
      id: 'freq-next-1', trace: (i) => traceFrequency(i.a, i.b, 'anagram'), input: { a: 'listen', b: 'silent' }, rng,
      randomInput: (r) => { const a = word(r, 5, 'abcde'); const b = shuffled(r, [...a]); if (r() < 0.5) b[randInt(r, 0, 4)] = 'z'; return { a, b: b.join('') }; },
      inputLabel: (i) => `"${i.a}" and "${i.b}"`,
      stateLabel: (cur) => `Counts after this step: ${Object.entries(cur.state.counts).map(([c, n]) => `${c}: ${n}`).join(', ') || '(none)'}.`,
      pickIndex: nextIs(['count', 'uncount', 'mismatch', 'result']),
      misconceptions: anagramMisconceptions,
    }),
    { id: 'freq-err-1', type: 'find-error', prompt: 'This says "aab" and "abb" are anagrams. Which line is wrong?', code: `def is_anagram(a, b):
    if len(a) != len(b):
        return False
    return set(a) == set(b)`, options: ['def is_anagram(a, b):', 'if len(a) != len(b):', 'return False', 'return set(a) == set(b)'], answer: 3, explanation: 'Sets forget how many times each letter occurs: {"a", "b"} for both. Compare the counts instead.', hint: 'What does a set keep, and what does it throw away?' },
  ],
};

export default [palindrome, frequencyCounting];
