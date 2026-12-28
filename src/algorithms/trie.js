import { createTrace } from '../engine/trace';

/*
 * Trie (DSA batch 2). State for TrieView: { root, marks: { nodeId: mark }, lists }, where a node is
 * { id, ch, end, children: { letter: node } } and its id is the prefix it spells ("" for the root).
 * Counter: character steps (one per letter followed or created).
 */
const newNode = (id, ch) => ({ id, ch, end: false, children: {} });

function wordsUnder(node, out = []) {
  if (node.end) out.push(node.id);
  for (const k of Object.keys(node.children).sort()) wordsUnder(node.children[k], out);
  return out;
}

export function trieNodeCount(root) {
  let n = 1;
  for (const c of Object.values(root.children)) n += trieNodeCount(c);
  return n;
}

export function traceTrie(words, query, mode = 'search') {
  const root = newNode('', '');
  const t = createTrace({ 'character steps': 0 });
  const st = (marks = {}, lists = []) => ({ root, marks, lists });
  const pathMarks = (prefix, last = 'active') => {
    const m = {};
    for (let k = 0; k < prefix.length; k++) m[prefix.slice(0, k + 1)] = k === prefix.length - 1 ? last : 'compare';
    return m;
  };
  t.step({ line: 'init', message: 'Start with an empty root. Each node stands for a prefix; children are labelled with the next letter.', vars: {}, state: st() });
  for (const word of words) {
    let node = root;
    for (let k = 0; k < word.length; k++) {
      const ch = word[k];
      const prefix = word.slice(0, k + 1);
      t.count('character steps');
      if (node.children[ch]) {
        node = node.children[ch];
        t.step({ line: 'follow', message: `insert "${word}": '${ch}' already exists under "${prefix.slice(0, -1) || 'root'}" — follow it (shared prefix "${prefix}").`, vars: { word, ch, prefix }, state: st(pathMarks(prefix)) });
      } else {
        node.children[ch] = newNode(prefix, ch);
        node = node.children[ch];
        t.step({ line: 'create', message: `insert "${word}": no '${ch}' under "${prefix.slice(0, -1) || 'root'}" — create node "${prefix}".`, vars: { word, ch, prefix }, state: st(pathMarks(prefix, 'found')) });
      }
    }
    const was = node.end;
    node.end = true;
    t.step({ line: 'mark-end', message: `Mark "${word}" as the end of a word${was ? ' (it was already there — nothing new)' : ''}.`, vars: { word }, state: st({ ...pathMarks(word), [word]: 'found' }) });
  }
  let node = root;
  for (let k = 0; k < query.length; k++) {
    const ch = query[k];
    const prefix = query.slice(0, k + 1);
    t.count('character steps');
    if (!node.children[ch]) {
      t.step({ line: 'missing', message: `${mode} "${query}": no '${ch}' after "${prefix.slice(0, -1) || 'root'}" — "${query}" is ${mode === 'prefix' ? 'not a prefix of any word' : 'not in the trie'}.`, vars: { query, found: false, words: [] }, state: st(pathMarks(prefix.slice(0, -1), 'compare'), [{ label: 'Result', items: mode === 'prefix' ? ['(no words)'] : ['not found'] }]) });
      return t.steps;
    }
    node = node.children[ch];
    t.step({ line: 'walk', message: `${mode} "${query}": follow '${ch}' to "${prefix}".`, vars: { query, ch, prefix }, state: st(pathMarks(prefix)) });
  }
  if (mode === 'prefix') {
    const found = wordsUnder(node);
    const marks = pathMarks(query);
    for (const w of found) marks[w] = 'found';
    t.step({ line: 'collect', message: `All words below "${query}": ${found.length ? found.join(', ') : 'none'} (${found.length}). Reaching the prefix took ${query.length} steps, whatever the number of words.`, vars: { query, found: found.length > 0, words: found }, state: st(marks, [{ label: 'Words with this prefix', items: found.length ? found : ['(none)'] }]) });
  } else {
    t.step({ line: node.end ? 'found' : 'not-word', message: node.end ? `"${query}" ends at a word-end node — found, in ${query.length} steps.` : `"${query}" exists only as a prefix (no word-end mark here) — not a stored word.`, vars: { query, found: node.end, words: node.end ? [query] : [] }, state: st({ ...pathMarks(query, node.end ? 'found' : 'compare') }, [{ label: 'Result', items: [node.end ? 'found' : 'not found'] }]) });
  }
  return t.steps;
}
