import { createTrace } from '../engine/trace';

/* String state: { chars: string[], marks: { i: mark }, pointers: { name: i }, counts?: { ch: n }, result: boolean | null, label } */

const isAlnum = (c) => /[\p{L}\p{N}]/u.test(c);

// ── Palindrome: two pointers ────────────────────────────────────────────────
export function tracePalindrome(text, mode = 'exact') {
  const chars = [...text];
  const clean = mode === 'clean';
  const same = (a, b) => (clean ? a.toLowerCase() === b.toLowerCase() : a === b);
  const t = createTrace({ comparisons: 0 });
  const done = {};
  const st = (i, j, marks = {}, result = null) => ({ chars, marks: { ...done, ...marks }, pointers: { i, j }, result, label: 'Text' });
  let i = 0;
  let j = chars.length - 1;
  t.step({ line: null, message: `Two pointers: i at the start (0), j at the end (${j}). Compare s[i] with s[j] and move both inward${clean ? ', ignoring case and skipping anything that is not a letter or digit' : ''}.`, vars: { i, j }, state: st(i, j) });
  while (i < j) {
    if (clean && !isAlnum(chars[i])) {
      t.step({ line: 'skip', message: `s[${i}] = '${chars[i]}' is not a letter or digit — skip it (i → ${i + 1}).`, vars: { i, j }, state: st(i, j, { [i]: 'eliminated' }) });
      done[i] = 'eliminated';
      i++;
      continue;
    }
    if (clean && !isAlnum(chars[j])) {
      t.step({ line: 'skip', message: `s[${j}] = '${chars[j]}' is not a letter or digit — skip it (j → ${j - 1}).`, vars: { i, j }, state: st(i, j, { [j]: 'eliminated' }) });
      done[j] = 'eliminated';
      j--;
      continue;
    }
    t.count('comparisons');
    if (!same(chars[i], chars[j])) {
      t.step({ line: 'mismatch', message: `s[${i}] = '${chars[i]}' ≠ s[${j}] = '${chars[j]}'${clean ? ' (even ignoring case)' : ''} → NOT a palindrome. Stop at the first mismatch.`, vars: { i, j }, state: st(i, j, { [i]: 'error', [j]: 'error' }, false) });
      t.step({ line: null, message: `"${text}" is not a palindrome (${t.counters.comparisons} comparison${t.counters.comparisons > 1 ? 's' : ''}).`, vars: { i, j, result: false }, state: st(i, j, { [i]: 'error', [j]: 'error' }, false) });
      return t.steps;
    }
    t.step({ line: 'compare', message: `Compare s[${i}] = '${chars[i]}' and s[${j}] = '${chars[j]}'${clean && chars[i] !== chars[j] ? ' (same letter, ignoring case)' : ''}: equal → move both pointers inward.`, vars: { i, j }, state: st(i, j, { [i]: 'found', [j]: 'found' }) });
    done[i] = 'sorted';
    done[j] = 'sorted';
    i++;
    j--;
  }
  t.step({ line: 'done', message: `i = ${i} ≥ j = ${j}: the pointers met without a mismatch → "${text}" IS a palindrome (${t.counters.comparisons} comparison${t.counters.comparisons === 1 ? '' : 's'} for ${chars.length} characters).`, vars: { i, j, result: true }, state: st(i, j, {}, true) });
  return t.steps;
}

// ── Frequency counting and anagrams ─────────────────────────────────────────
export function traceFrequency(a, b = '', mode = 'count') {
  const A = [...a];
  const B = [...b];
  const counts = {};
  const t = createTrace({ 'characters read': 0 });
  const st = (chars, label, i, marks = {}, result = null) => ({ chars, marks, pointers: i === null ? {} : { i }, counts: { ...counts }, result, label });

  if (mode === 'count') {
    t.step({ line: null, message: `Count every character of "${a}" in one pass, using a map from character to count.`, vars: {}, state: st(A, 'Text', null) });
    A.forEach((c, i) => {
      t.count('characters read');
      counts[c] = (counts[c] ?? 0) + 1;
      t.step({ line: 'count', message: `s[${i}] = '${c}': count['${c}'] becomes ${counts[c]}.`, vars: { i, ch: c, count: counts[c] }, state: st(A, 'Text', i, { [i]: 'active' }) });
    });
    const entries = Object.entries(counts);
    const max = Math.max(0, ...entries.map(([, n]) => n));
    const top = entries.filter(([, n]) => n === max).map(([c]) => `'${c}'`);
    const unique = A.find((c) => counts[c] === 1);
    t.step({ line: 'result', message: entries.length ? `Most frequent: ${top.join(', ')} (${max} time${max > 1 ? 's' : ''}). First character that appears only once: ${unique === undefined ? 'none' : `'${unique}'`}. One pass over ${A.length} characters — O(n).` : 'The text is empty, so every count is 0.', vars: { max }, state: st(A, 'Text', null) });
    return t.steps;
  }

  t.step({ line: null, message: `Are "${a}" and "${b}" anagrams (the same letters, rearranged)? Count the letters of the first word up, then count the second word down.`, vars: {}, state: st(A, 'First word', null) });
  if (A.length !== B.length) {
    t.step({ line: 'length', message: `Lengths differ (${A.length} vs ${B.length}) → not anagrams. No counting needed.`, vars: { lenA: A.length, lenB: B.length }, state: st(A, 'First word', null, {}, false) });
    return t.steps;
  }
  t.step({ line: 'length', message: `Both words have ${A.length} characters — compare their letter counts.`, vars: { lenA: A.length, lenB: B.length }, state: st(A, 'First word', null) });
  A.forEach((c, i) => {
    t.count('characters read');
    counts[c] = (counts[c] ?? 0) + 1;
    t.step({ line: 'count', message: `First word, position ${i}: '${c}' → count['${c}'] = ${counts[c]}.`, vars: { i, ch: c, count: counts[c] }, state: st(A, 'First word', i, { [i]: 'active' }) });
  });
  for (let i = 0; i < B.length; i++) {
    const c = B[i];
    t.count('characters read');
    if (!counts[c]) {
      t.step({ line: 'mismatch', message: `Second word, position ${i}: '${c}', but count['${c}'] is ${counts[c] ?? 0} — the second word has more '${c}'s than the first → not anagrams.`, vars: { i, ch: c, count: counts[c] ?? 0 }, state: st(B, 'Second word', i, { [i]: 'error' }, false) });
      return t.steps;
    }
    counts[c]--;
    t.step({ line: 'uncount', message: `Second word, position ${i}: '${c}' → count['${c}'] = ${counts[c]}.`, vars: { i, ch: c, count: counts[c] }, state: st(B, 'Second word', i, { [i]: 'active' }) });
  }
  t.step({ line: 'result', message: `Every count is back to 0 → "${a}" and "${b}" ARE anagrams. ${2 * A.length} characters read — O(n), with one counter per distinct character.`, vars: {}, state: st(B, 'Second word', null, {}, true) });
  return t.steps;
}
