import { traceTrie, trieNodeCount } from '../algorithms/trie';
import { TrieView } from '../engine/views/StructureViews';
import { selectField, textField } from '../engine/fields';
import { pickOne, predictNext, traceState } from '../practice/generators';

const parseWords = (text) => text.split(/[\s,]+/).filter(Boolean);
const POOL = ['car', 'cat', 'cart', 'care', 'dog', 'dot', 'do', 'card', 'cab', 'door'];
const randomWords = (r, n = 4) => [...new Set(Array.from({ length: n }, () => POOL[Math.floor(r() * POOL.length)]))];
function trieMisconceptions({ next }) {
  const out = [];
  const { word, ch, prefix, query } = next.vars;
  const parent = (p) => p.slice(0, -1) || 'root';
  if (next.line === 'follow') out.push(`insert "${word}": no '${ch}' under "${parent(prefix)}" — create node "${prefix}".`); // duplicates shared prefixes
  if (next.line === 'create') out.push(`insert "${word}": '${ch}' already exists under "${parent(prefix)}" — follow it (shared prefix "${prefix}").`);
  if (next.line === 'walk') out.push(`search "${query}": no '${ch}' after "${parent(prefix)}" — "${query}" is not in the trie.`);
  if (next.line === 'mark-end') out.push(`insert "${word}": no '${word.at(-1)}' under "${word.slice(0, -1) || 'root'}" — create node "${word}${word.at(-1)}".`);
  return out;
}

const WORDS = { maxLength: 48, minLength: 1, allowed: /^[a-z ,]*$/, allowedLabel: 'lower-case letters, separated by commas or spaces' };

export const trie = {
  topicId: 'trie',
  subtopicId: 'insert',
  title: 'Trie: Insert, Search and Prefixes',
  summary: 'A tree of letters where every path from the root spells a prefix — words that share a beginning share nodes.',
  content: {
    introduction: `A **trie** (prefix tree, pronounced "try") stores a set of strings letter by letter. The root is the empty prefix; each edge adds one letter; a node therefore stands for the prefix spelled on the path to it. A node is marked **end of word** when a stored word ends there.

- **Insert** a word: walk from the root letter by letter, **following** existing children and **creating** missing ones; mark the last node as a word end.
- **Search** a word: walk the same way; it is stored only if every letter exists **and** the last node is a word end ("ca" can be a prefix without being a word).
- **Prefix matching / autocomplete**: walk to the prefix's node, then collect every word end below it.

Each operation costs **O(L)** for a word of length L — independent of how many words are stored.`,
    motivation: 'A hash set answers "is this word stored?" but not "which words start with car?". A trie answers both in time proportional to the word length, which is why it powers autocomplete, spell checkers and routing tables.',
    realWorld: ['Autocomplete in search boxes and phone keyboards', 'Spell checking and word games (Boggle, Scrabble solvers)', 'IP routing: longest-prefix match', 'Dictionary and phone-book lookup by prefix', 'Counting distinct prefixes or substrings'],
    concepts: ['Node = prefix; edge = one letter', 'Shared prefixes share nodes', 'End-of-word marker', 'Search vs prefix check', 'Collecting words below a node (DFS)', 'O(L) per operation; memory per stored letter'],
    howItWorks: ['Start at the root for every operation.', 'Insert: for each letter, follow the child if it exists, otherwise create it; mark the last node as a word end.', 'Search: follow each letter; if a letter is missing the word is absent; at the end check the word-end mark.', 'Prefix: follow the prefix\'s letters; every word end in the subtree below is a word with that prefix.'],
    complexity: {
      rows: [
        { label: 'Insert / search', value: 'O(L)', note: 'L = length of the word; independent of the number of words n.' },
        { label: 'Prefix query', value: 'O(P + K)', note: 'P = prefix length, K = size of the subtree that is listed.' },
        { label: 'Space', value: 'O(total letters)', note: 'At most one node per letter inserted; shared prefixes save space.' },
      ],
      properties: ['Ordered (children by letter)', 'No hashing collisions', 'Prefix-aware'],
    },
    advantages: ['Lookups cost O(L) regardless of how many words are stored', 'Prefix queries and autocomplete come for free', 'Words come out in alphabetical order with a DFS'],
    limitations: ['Uses more memory than a hash set (one node per letter, plus child links)', 'Large alphabets make child arrays big (use maps or compressed tries)', 'Not useful when you never need prefixes'],
    mistakes: [
      { mistake: 'Treating "the path exists" as "the word exists".', fix: 'Check the end-of-word mark: "ca" exists as a path when "cat" is stored, but it is not a word.' },
      { mistake: 'Creating a new branch for every word.', fix: 'Follow existing children first — that is where the sharing (and the memory saving) comes from.' },
      { mistake: 'Forgetting to mark the end of a word that is a prefix of another ("car" inside "cart").', fix: 'Insert always marks the last node, even when no new node was created.' },
    ],
  },
  visual: {
    fields: [
      textField('words', 'Words to insert', WORDS, 'Lower-case words, separated by commas'),
      textField('query', 'Query', { maxLength: 10, minLength: 1, allowed: /^[a-z]*$/, allowedLabel: 'lower-case letters' }),
      selectField('mode', 'Query type', [{ value: 'search', label: 'Search for the word' }, { value: 'prefix', label: 'All words with this prefix' }]),
    ],
    defaults: { words: 'car, cat, cart, dog, do', query: 'car', mode: 'prefix' },
    presets: [
      { label: 'Autocomplete "car"', input: { words: 'car, cat, cart, dog, do', query: 'car', mode: 'prefix' } },
      { label: 'Search "ca" (prefix, not a word)', input: { words: 'car, cat, cart', query: 'ca', mode: 'search' } },
      { label: 'Search a missing word', input: { words: 'dog, dot, door', query: 'dig', mode: 'search' } },
      { label: 'Word inside a word: "do" in "dog"', input: { words: 'dog, do', query: 'do', mode: 'search' } },
    ],
    random: () => ({ words: randomWords(Math.random, 5).join(', '), query: POOL[Math.floor(Math.random() * POOL.length)].slice(0, 2), mode: 'prefix' }),
    validate: ({ words }) => (parseWords(words).length ? null : 'Enter at least one word.'),
    trace: ({ words, query, mode }) => traceTrie(parseWords(words), query, mode),
    View: TrieView,
    legend: [{ mark: 'active', label: 'Current node' }, { mark: 'compare', label: 'Path so far' }, { mark: 'found', label: 'New node / result' }, { mark: 'end', label: 'End of a word' }],
  },
  code: {
    pseudo: `structure Node: children (letter → Node), isEnd
root ← new Node                                       //@init
function insert(word)
  node ← root
  for each letter c of word do
    if c not in node.children then node.children[c] ← new Node   //@create
    node ← node.children[c]                           //@follow
  node.isEnd ← true                                   //@mark-end
function walk(s)
  node ← root
  for each letter c of s do
    if c not in node.children then return null        //@missing
    node ← node.children[c]                           //@walk
  return node
search(w) = walk(w) ≠ null and walk(w).isEnd           //@found,not-word
startsWith(p) = all word ends below walk(p)            //@collect`,
    python: `class Node:
    def __init__(self):
        self.children = {}
        self.is_end = False


root = Node()                                          #@init


def insert(word):
    node = root
    for c in word:
        if c not in node.children:
            node.children[c] = Node()                  #@create
        node = node.children[c]                        #@follow
    node.is_end = True                                 #@mark-end


def walk(s):
    node = root
    for c in s:
        if c not in node.children:
            return None                                #@missing
        node = node.children[c]                        #@walk
    return node


def search(word):
    node = walk(word)
    return node is not None and node.is_end            #@found,not-word


def starts_with(prefix):
    found, node = [], walk(prefix)

    def collect(n, path):
        if n.is_end:
            found.append(path)
        for c in sorted(n.children):
            collect(n.children[c], path + c)
    if node:
        collect(node, prefix)
    return found                                       #@collect


for w in ["car", "cat", "cart", "dog", "do"]:
    insert(w)
print(search("cat"), search("ca"), starts_with("car"))`,
    cpp: `#include <iostream>
#include <map>
#include <memory>
#include <string>
#include <vector>
using namespace std;

struct Node {
    map<char, unique_ptr<Node>> children;
    bool isEnd = false;
};

Node root;                                                          //@init

void insertWord(const string& word) {
    Node* node = &root;
    for (char c : word) {
        if (!node->children.count(c)) node->children[c] = make_unique<Node>();   //@create
        node = node->children[c].get();                             //@follow
    }
    node->isEnd = true;                                             //@mark-end
}

Node* walk(const string& s) {
    Node* node = &root;
    for (char c : s) {
        if (!node->children.count(c)) return nullptr;               //@missing
        node = node->children[c].get();                             //@walk
    }
    return node;
}

bool search(const string& w) { Node* n = walk(w); return n && n->isEnd; }   //@found,not-word

void collect(Node* n, const string& path, vector<string>& out) {
    if (n->isEnd) out.push_back(path);
    for (auto& [c, child] : n->children) collect(child.get(), path + c, out);
}

vector<string> startsWith(const string& p) {
    vector<string> out;
    if (Node* n = walk(p)) collect(n, p, out);
    return out;                                                     //@collect
}

int main() {
    for (string w : {"car", "cat", "cart", "dog", "do"}) insertWord(w);
    cout << boolalpha << search("cat") << " " << search("ca");
    for (auto& w : startsWith("car")) cout << " " << w;
    cout << endl;
}`,
    java: `import java.util.*;

public class Trie {
    static class Node {
        TreeMap<Character, Node> children = new TreeMap<>();
        boolean isEnd;
    }

    static Node root = new Node();                                  //@init

    static void insert(String word) {
        Node node = root;
        for (char c : word.toCharArray()) {
            if (!node.children.containsKey(c)) node.children.put(c, new Node());   //@create
            node = node.children.get(c);                            //@follow
        }
        node.isEnd = true;                                          //@mark-end
    }

    static Node walk(String s) {
        Node node = root;
        for (char c : s.toCharArray()) {
            if (!node.children.containsKey(c)) return null;         //@missing
            node = node.children.get(c);                            //@walk
        }
        return node;
    }

    static boolean search(String w) { Node n = walk(w); return n != null && n.isEnd; }   //@found,not-word

    static void collect(Node n, String path, List<String> out) {
        if (n.isEnd) out.add(path);
        for (Map.Entry<Character, Node> e : n.children.entrySet()) collect(e.getValue(), path + e.getKey(), out);
    }

    static List<String> startsWith(String p) {
        List<String> out = new ArrayList<>();
        Node n = walk(p);
        if (n != null) collect(n, p, out);
        return out;                                                 //@collect
    }

    public static void main(String[] args) {
        for (String w : new String[]{"car", "cat", "cart", "dog", "do"}) insert(w);
        System.out.println(search("cat") + " " + search("ca") + " " + startsWith("car"));
    }
}`,
  },
  lineNotes: {
    init: 'The root is the empty prefix; every word starts here.',
    create: 'No child for this letter yet: create one. This only happens where a word leaves all earlier words.',
    follow: 'Move down to the child for this letter (existing or just created).',
    'mark-end': 'Remember that a word ends here — the path alone does not mean a word was stored.',
    missing: 'A letter has no child: no stored word continues this way.',
    walk: 'Follow the query letter by letter.',
    found: 'Every letter was found AND the last node is marked as a word end.',
    'not-word': 'The letters exist, but no word ends here — it is only a prefix of longer words.',
    collect: 'Every word end in the subtree below the prefix node is a word with that prefix.',
  },
  predict: { misconceptions: trieMisconceptions },
  practice: (rng) => [
    { id: 'trie-mcq-1', type: 'mcq', prompt: 'A trie holds "cart" only. What does search("car") return?', options: ['True — the letters c, a, r exist', 'False — "car" is a prefix but no word ends there', 'True — every prefix of a word is a word', 'It depends on the insertion order'], answer: 1, explanation: 'The path exists, but the node for "car" is not marked as a word end.', hint: 'What does the end-of-word mark mean?', check: () => traceTrie(['cart'], 'car', 'search').at(-1).vars.found === false },
    { id: 'trie-mcq-2', type: 'mcq', prompt: 'How many nodes (including the root) does a trie with "car", "cat" and "cart" have?', options: ['6', '7', '9', '11'], answer: 0, explanation: 'root, c, ca, car, cat, cart — shared prefixes share nodes: 5 + 1 = 6.', hint: 'Count distinct prefixes, plus the root.' },
    { id: 'trie-mcq-3', type: 'mcq', prompt: 'With 1,000,000 stored words, searching for a 6-letter word takes about…', options: ['6 steps', 'log₂ 1,000,000 ≈ 20 steps', '1,000,000 steps', '6 × 1,000,000 steps'], answer: 0, explanation: 'One step per letter: O(L), independent of the number of words.', hint: 'What does each step of the search consume?' },
    traceState({
      id: 'trie-trace-1', trace: (i) => traceTrie(i.words, 'z', 'search'), input: { words: ['dog', 'dot', 'do', 'door'] }, rng,
      randomInput: (r) => ({ words: randomWords(r, 5) }),
      pick: (s) => s.at(-1), select: (s) => [trieNodeCount(s.state.root)],
      prompt: (i) => `Words ${i.words.join(', ')} are inserted into an empty trie. How many nodes does it have, counting the root?`,
      explanation: (i) => `${trieNodeCount(traceTrie(i.words, 'z', 'search').at(-1).state.root)} — one per distinct prefix of the words, plus the root.`,
      hint: 'List every distinct prefix (d, do, dog, …) and add 1 for the root.',
    }),
    predictNext({
      id: 'trie-next-1', trace: (i) => traceTrie(i.words, i.query, 'search'), input: { words: ['car', 'cat', 'cart'], query: 'cart' }, rng,
      randomInput: (r) => { const words = randomWords(r, 4); return { words, query: words[0] }; },
      inputLabel: (i) => `insert ${i.words.join(', ')}, then search "${i.query}"`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 1 && ['follow', 'create'].includes(steps[k + 1]?.line) && steps[k + 1].vars.prefix.length > 1 ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: trieMisconceptions,
    }),
    { id: 'trie-err-1', type: 'find-error', prompt: 'After inserting "cart", this search wrongly reports that "car" is a stored word. Which line is wrong?', code: `def search(word):
    node = root
    for c in word:
        if c not in node.children:
            return False
        node = node.children[c]
    return True`, options: ['node = root', 'if c not in node.children:', 'node = node.children[c]', 'return True'], answer: 3, explanation: 'Reaching the last letter only proves the prefix exists. It must return node.is_end.', hint: 'What distinguishes a word from a prefix?' },
  ],
};

export default [trie];
