import { traceBuild, traceCompare } from '../algorithms/stringOps';
import { StringView } from '../engine/views/StructureViews';
import { selectField, textField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const words = (text) => text.split(/\s+/).filter(Boolean);
const randomWord = (r, n) => Array.from({ length: n }, () => 'abcde'[randInt(r, 0, 4)]).join('');
function strMisconceptions({ next }) {
  const out = [];
  if (next.line === 'concat') {
    const { piece, cost, copied } = next.vars;
    out.push(`result = result + "${piece}": copy 0 old + ${piece.length} new characters = ${piece.length}. Total copied: ${copied - cost + piece.length}.`); // thinks only the new part is copied
  }
  if (next.line === 'append') {
    const { piece, copied } = next.vars;
    out.push(`Append "${piece}": copy just its ${piece.length} characters. Total copied: ${copied - piece.length}.`); // forgets to count the piece
  }
  if (next.line === 'differ' || next.line === 'same') {
    const m = next.message;
    if (next.line === 'differ') out.push(m.includes('" < "') ? m.replace('" < "', '" > "') : m.replace('" > "', '" < "'));   // reverses the order
  }
  return out.filter((m) => m !== next.message);
}

export const stringOperations = {
  topicId: 'strings',
  subtopicId: 'string-operations',
  title: 'String Operations: Comparison and Building Strings',
  summary: 'How strings are compared character by character, and why building a string by repeated concatenation is quadratic.',
  content: {
    introduction: `A **string** is a sequence of **characters**, stored like an array: each character has an index and a numeric **code** (ASCII/Unicode). Many languages (Java, Python, JavaScript, C#) make strings **immutable**: an operation never changes a string, it creates a new one.

**Comparison** is **lexicographic** (dictionary order): compare position by position; the **first different character decides**, by its code. If one string runs out first, the shorter one (a **prefix**) comes first: "car" < "cart". Codes explain surprises such as "Zebra" < "apple" (capital letters have smaller codes).

**Building** a string piece by piece with s = s + piece copies the whole old string every time, because s is immutable. For k pieces that is 1 + 2 + … ≈ **O(n²)** characters copied in total. A **builder** (Java StringBuilder, Python list + "".join, C++ std::string::append) keeps a growable character array and copies each character only once (amortised): **O(n)**.`,
    motivation: 'Comparison drives sorting, searching and dictionaries; concatenation in a loop is one of the most common hidden O(n²) performance bugs in real code.',
    realWorld: ['Sorting names alphabetically', 'Building CSV/JSON/HTML output in a loop', 'Log messages and report generation', 'Case-insensitive search (normalising codes)', 'Version strings ("1.10" vs "1.9" compare as text!)'],
    concepts: ['Characters and codes (ASCII/Unicode)', 'Lexicographic order', 'Prefix rule', 'Immutability', 'Concatenation copies O(len)', 'Builders: amortised O(1) per character', 'Character arrays'],
    howItWorks: ['Compare: walk both strings with one index; at the first difference return which code is smaller.', 'If no difference is found, the shorter string is smaller (equal lengths: the strings are equal).', 'Concatenate: allocate len(a) + len(b) characters and copy both.', 'Builder: append each piece to a growable buffer; convert to a string once at the end.'],
    complexity: {
      rows: [
        { label: 'Compare', value: 'O(min(|a|, |b|))', note: 'Stops at the first difference.' },
        { label: 'Concatenate k pieces with +', value: 'O(n · k) ≈ O(n²)', note: 'Each step copies the whole result so far.' },
        { label: 'Builder / join', value: 'O(n)', note: 'Every character is copied once (amortised).' },
      ],
      properties: ['Strings are character arrays', 'Immutable in Java, Python, JavaScript'],
    },
    advantages: ['Immutable strings are safe to share and to use as dictionary keys', 'Comparison is simple and predictable', 'Builders make construction linear'],
    limitations: ['Every "modification" of an immutable string allocates a new one', 'Lexicographic order is not numeric order ("10" < "9")', 'Unicode makes "character" and "code" more subtle (combining marks, surrogate pairs)'],
    mistakes: [
      { mistake: 'Building output with s += piece in a long loop.', fix: 'Use a builder or collect pieces and join once.' },
      { mistake: 'Comparing numeric strings as text.', fix: 'Convert to numbers first: "10" < "9" lexicographically.' },
      { mistake: 'Using == on strings in Java.', fix: '== compares references; use equals() / compareTo().' },
    ],
  },
  visual: {
    fields: [
      selectField('mode', 'Operation', [{ value: 'compare', label: 'Compare a and b' }, { value: 'concat', label: 'Build with + (immutable strings)' }, { value: 'builder', label: 'Build with a builder' }]),
      textField('a', 'a (compare) / pieces separated by spaces (build)', { maxLength: 30, minLength: 0 }),
      textField('b', 'b (compare only)', { maxLength: 12, minLength: 0 }),
    ],
    defaults: { mode: 'compare', a: 'cart', b: 'care' },
    presets: [
      { label: 'Compare "cart" and "care"', input: { mode: 'compare', a: 'cart', b: 'care' } },
      { label: 'A prefix comes first: "car" vs "cart"', input: { mode: 'compare', a: 'car', b: 'cart' } },
      { label: 'Capitals first: "Zebra" vs "apple"', input: { mode: 'compare', a: 'Zebra', b: 'apple' } },
      { label: 'Build "ab cd ef gh ij kl" with +', input: { mode: 'concat', a: 'ab cd ef gh ij kl', b: '' } },
      { label: 'Build the same with a builder', input: { mode: 'builder', a: 'ab cd ef gh ij kl', b: '' } },
    ],
    random: () => ({ mode: 'compare', a: randomWord(Math.random, 4), b: randomWord(Math.random, 4) }),
    validate: ({ mode, a }) => (mode !== 'compare' && !words(a).length ? 'Enter at least one piece, separated by spaces.' : mode !== 'compare' && words(a).length > 8 ? 'At most 8 pieces.' : null),
    trace: ({ mode, a, b }) => (mode === 'compare' ? traceCompare(a, b) : traceBuild(words(a), mode)),
    View: StringView,
    legend: [{ mark: 'found', label: 'Equal / newly appended' }, { mark: 'compare', label: 'First difference' }, { mark: 'active', label: 'Copied again' }],
  },
  code: {
    pseudo: `function compare(a, b)                               //@init
  for i ← 0 to min(|a|, |b|) − 1 do
    if a[i] = b[i] then continue                      //@same
    return a[i] < b[i] ? −1 : 1                       //@differ
  return sign(|a| − |b|)                              //@prefix
function buildConcat(pieces)
  s ← ""; for p in pieces: s ← s + p   (copies |s| + |p|)   //@concat
function buildWithBuilder(pieces)
  buf ← builder; for p in pieces: buf.append(p)  (copies |p|)   //@append
  return buf.toString()                               //@done`,
    python: `def compare(a, b):                                    #@init
    for x, y in zip(a, b):
        if x == y:
            continue                                  #@same
        return -1 if x < y else 1                     #@differ
    return (len(a) > len(b)) - (len(a) < len(b))      #@prefix


def build_concat(pieces):
    s = ""
    for p in pieces:
        s = s + p        # copies len(s) + len(p)     #@concat
    return s


def build_join(pieces):
    parts = []
    for p in pieces:
        parts.append(p)  # copies nothing yet         #@append
    return "".join(parts)                             #@done


print(compare("cart", "care"), compare("car", "cart"), build_concat(["ab", "cd"]), build_join(["ab", "cd"]))`,
    cpp: `#include <iostream>
#include <string>
#include <vector>
using namespace std;

int compareStrings(const string& a, const string& b) {               //@init
    for (size_t i = 0; i < min(a.size(), b.size()); i++) {
        if (a[i] == b[i]) continue;                                   //@same
        return a[i] < b[i] ? -1 : 1;                                  //@differ
    }
    return (a.size() > b.size()) - (a.size() < b.size());             //@prefix
}

string buildConcat(const vector<string>& pieces) {
    string s;
    for (const string& p : pieces) s = s + p;   // a new string each time   //@concat
    return s;
}

string buildAppend(const vector<string>& pieces) {
    string s;
    for (const string& p : pieces) s.append(p); // amortised O(|p|)    //@append
    return s;                                                         //@done
}

int main() {
    cout << compareStrings("cart", "care") << " " << compareStrings("car", "cart") << " "
         << buildConcat({"ab", "cd"}) << " " << buildAppend({"ab", "cd"}) << endl;
}`,
    java: `public class StringOps {
    static int compare(String a, String b) {                                 //@init
        for (int i = 0; i < Math.min(a.length(), b.length()); i++) {
            if (a.charAt(i) == b.charAt(i)) continue;                         //@same
            return a.charAt(i) < b.charAt(i) ? -1 : 1;                        //@differ
        }
        return Integer.signum(a.length() - b.length());                       //@prefix
    }

    static String buildConcat(String[] pieces) {
        String s = "";
        for (String p : pieces) s = s + p;   // copies the whole string     //@concat
        return s;
    }

    static String buildWithBuilder(String[] pieces) {
        StringBuilder sb = new StringBuilder();
        for (String p : pieces) sb.append(p);                                  //@append
        return sb.toString();                                                 //@done
    }

    public static void main(String[] args) {
        System.out.println(compare("cart", "care") + " " + compare("car", "cart") + " "
            + buildConcat(new String[] {"ab", "cd"}) + " " + buildWithBuilder(new String[] {"ab", "cd"}));
    }
}`,
  },
  lineNotes: {
    init: 'Start at the first character of both strings.',
    same: 'Equal characters: the order is not decided yet.',
    differ: 'The first difference decides, by character code.',
    prefix: 'No difference within the shorter length: the shorter string comes first.',
    concat: 'An immutable string cannot grow: a new one is allocated and BOTH parts are copied.',
    append: 'The builder writes only the new characters at the end of its buffer.',
    done: 'The finished string.',
  },
  predict: { misconceptions: strMisconceptions },
  practice: (rng) => [
    { id: 'so-mcq-1', type: 'mcq', prompt: 'Why is repeated string concatenation in Java (s = s + piece in a loop) O(n²)?', options: ['Java strings are linked lists', 'Strings are immutable, so each + copies the whole string built so far', 'The garbage collector runs every time', 'It is not — it is O(n)'], answer: 1, explanation: 'Copying 1 + 2 + … + n characters is O(n²). StringBuilder copies each character once.', hint: 'What happens to the old string?' },
    { id: 'so-mcq-2', type: 'mcq', prompt: 'Which comes first in lexicographic (code) order?', options: ['"apple"', '"Zebra"', 'They are equal', 'It depends on the length'], answer: 1, explanation: 'Capital letters have smaller codes ("Z" = 90 < "a" = 97); the first character decides.', hint: 'Compare the codes of the first characters.', check: () => traceCompare('Zebra', 'apple').at(-1).vars.result === -1 },
    { id: 'so-mcq-3', type: 'mcq', prompt: 'Building "ab cd ef gh ij kl" (6 pieces of 2) with + copies how many characters in total?', options: ['12', '24', '42', '72'], answer: 2, explanation: '2 + 4 + 6 + 8 + 10 + 12 = 42; a builder copies only 12.', hint: 'Each step copies the whole result so far.', check: () => traceBuild(['ab', 'cd', 'ef', 'gh', 'ij', 'kl'], 'concat').at(-1).vars.copied === 42 },
    traceState({
      id: 'so-trace-1', trace: (i) => traceBuild(i.pieces, 'concat'), input: { pieces: ['abc', 'de', 'f', 'ghij'] }, rng,
      randomInput: (r) => ({ pieces: Array.from({ length: randInt(r, 3, 5) }, () => randomWord(r, randInt(r, 1, 4))) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.copied],
      prompt: (i) => `Build a string from the pieces ${i.pieces.map((p) => `"${p}"`).join(', ')} with s = s + piece (immutable strings). How many characters are copied in total?`,
      explanation: (i) => `${traceBuild(i.pieces, 'concat').at(-1).vars.copied}: each step copies the whole result so far.`,
      hint: 'Add up the length of the result after every step.',
    }),
    predictNext({
      id: 'so-next-1', trace: (i) => traceBuild(i.pieces, 'concat'), input: { pieces: ['ab', 'cd', 'ef', 'gh'] }, rng,
      randomInput: (r) => ({ pieces: Array.from({ length: 4 }, () => randomWord(r, randInt(r, 1, 3))) }),
      inputLabel: (i) => `build from ${i.pieces.map((p) => `"${p}"`).join(', ')} with +`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k >= 2 && steps[k + 1]?.line === 'concat' ? k : -1)).filter((k) => k >= 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: strMisconceptions,
    }),
    { id: 'so-err-1', type: 'find-error', prompt: 'This comparison says "car" and "cart" are equal. Which line is wrong?', code: `def compare(a, b):
    for x, y in zip(a, b):
        if x != y:
            return -1 if x < y else 1
    return 0`, options: ['for x, y in zip(a, b):', 'if x != y:', 'return -1 if x < y else 1', 'return 0'], answer: 3, explanation: 'zip stops at the shorter string, so a prefix looks equal. Compare the lengths at the end.', hint: 'What if one string is a prefix of the other?' },
  ],
};

export default [stringOperations];
