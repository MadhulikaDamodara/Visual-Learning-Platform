import { createTrace } from '../engine/trace';

/*
 * String matching (DSA batch 3e): naive, Knuth–Morris–Pratt, Rabin–Karp, Z-algorithm.
 * Every tracer reports all (possibly overlapping) occurrences in vars.matches.
 */
const tape = (text, pattern, s, marks = {}, pmarks = {}, extra = {}) => ({
  chars: [...text], label: 'text', marks,
  second: { label: `pattern at shift ${s}`, chars: [...pattern], offset: s, marks: pmarks },
  ...extra,
});

// ── Naive ───────────────────────────────────────────────────────────────────
export function traceNaiveMatch(text, pattern) {
  const n = text.length; const m = pattern.length;
  const t = createTrace({ 'character comparisons': 0 });
  const matches = [];
  t.step({ line: 'init', message: `Slide "${pattern}" along "${text}": try every shift s from 0 to ${n - m} and compare character by character.`, vars: { matches: [] }, state: tape(text, pattern, 0) });
  for (let s = 0; s + m <= n; s++) {
    let j = 0;
    while (j < m) {
      t.count('character comparisons');
      if (text[s + j] !== pattern[j]) break;
      j++;
    }
    const same = Object.fromEntries(Array.from({ length: j }, (_, k) => [s + k, 'found']));
    const psame = Object.fromEntries(Array.from({ length: j }, (_, k) => [k, 'found']));
    if (j === m) {
      matches.push(s);
      t.step({ line: 'found', message: `Shift ${s}: all ${m} characters match — "${pattern}" occurs at index ${s}.`, vars: { s, matched: j, matches: [...matches] }, state: tape(text, pattern, s, same, psame) });
    } else {
      t.step({ line: 'mismatch', message: `Shift ${s}: ${j} character${j === 1 ? '' : 's'} match, then text[${s + j}] = '${text[s + j]}' ≠ pattern[${j}] = '${pattern[j]}'. Move the pattern one place right.`, vars: { s, matched: j, matches: [...matches] }, state: tape(text, pattern, s, { ...same, [s + j]: 'compare' }, { ...psame, [j]: 'compare' }) });
    }
  }
  t.step({ line: 'done', message: matches.length ? `"${pattern}" occurs at ${matches.length === 1 ? 'index' : 'indices'} ${matches.join(', ')}.` : `"${pattern}" does not occur in "${text}".`, vars: { matches: [...matches] }, state: tape(text, pattern, Math.max(0, n - m), Object.fromEntries(matches.flatMap((s) => Array.from({ length: m }, (_, k) => [s + k, 'found'])))) });
  return t.steps;
}

// ── Knuth–Morris–Pratt ──────────────────────────────────────────────────────
export function prefixFunction(p) {
  const lps = Array(p.length).fill(0);
  for (let i = 1, k = 0; i < p.length; i++) {
    while (k > 0 && p[i] !== p[k]) k = lps[k - 1];
    if (p[i] === p[k]) k++;
    lps[i] = k;
  }
  return lps;
}

export function traceKmp(text, pattern) {
  const n = text.length; const m = pattern.length;
  const t = createTrace({ 'character comparisons': 0 });
  const lps = Array(m).fill(null);
  lps[0] = 0;
  const lpsRow = (mark = {}) => [{ label: 'lps (longest proper prefix that is also a suffix)', values: [...lps], marks: mark }];
  t.step({ line: 'lps-init', message: `First build lps for "${pattern}": lps[i] = length of the longest proper prefix of pattern[0..i] that is also its suffix. lps[0] = 0.`, vars: { phase: 'lps' }, state: { chars: [...pattern], label: 'pattern', arrays: lpsRow({ 0: 'found' }) } });
  for (let i = 1, k = 0; i < m; i++) {
    while (k > 0 && pattern[i] !== pattern[k]) {
      t.count('character comparisons');
      const old = k;
      k = lps[k - 1];
      t.step({ line: 'lps-fallback', message: `pattern[${i}] = '${pattern[i]}' ≠ pattern[${old}] = '${pattern[old]}': fall back k = lps[${old - 1}] = ${k}.`, vars: { i, k, phase: 'lps' }, state: { chars: [...pattern], label: 'pattern', marks: { [i]: 'compare', [old]: 'compare' }, pointers: { i, k }, arrays: lpsRow() } });
    }
    t.count('character comparisons');
    if (pattern[i] === pattern[k]) k++;
    lps[i] = k;
    t.step({ line: 'lps-set', message: k > 0 ? `pattern[${i}] = '${pattern[i]}' = pattern[${k - 1}]: the border grows, lps[${i}] = ${k}.` : `pattern[${i}] = '${pattern[i]}' ≠ pattern[0] = '${pattern[0]}': no border, lps[${i}] = 0.`, vars: { i, k, phase: 'lps', lps: [...lps] }, state: { chars: [...pattern], label: 'pattern', marks: { [i]: k > 0 ? 'found' : 'compare' }, pointers: { i, k }, arrays: lpsRow({ [i]: 'active' }) } });
  }
  const full = [...lps];
  const matches = [];
  const row = (s, mark = {}) => [{ label: 'lps', values: full, offset: s, marks: mark }];
  t.step({ line: 'search-init', message: `Now scan the text once. i walks the text and never moves back; j = number of pattern characters matched so far.`, vars: { phase: 'search', lps: full }, state: tape(text, pattern, 0, {}, {}, { arrays: row(0) }) });
  for (let i = 0, j = 0; i < n; i++) {
    while (j > 0 && text[i] !== pattern[j]) {
      t.count('character comparisons');
      const old = j;
      j = full[j - 1];
      t.step({ line: 'fallback', message: `text[${i}] = '${text[i]}' ≠ pattern[${old}] = '${pattern[old]}': keep i, fall back j = lps[${old - 1}] = ${j} (the first ${j} characters still match).`, vars: { i, j, old, phase: 'search', matches: [...matches] }, state: tape(text, pattern, i - j, { [i]: 'compare' }, { [j]: 'compare' }, { pointers: { i }, arrays: row(i - j, { [old - 1]: 'active' }) }) });
    }
    t.count('character comparisons');
    if (text[i] === pattern[j]) {
      j++;
      if (j === m) {
        matches.push(i - m + 1);
        t.step({ line: 'found', message: `text[${i}] = pattern[${m - 1}]: all ${m} characters match — occurrence at index ${i - m + 1}. Continue with j = lps[${m - 1}] = ${full[m - 1]}.`, vars: { i, j, phase: 'search', matches: [...matches] }, state: tape(text, pattern, i - m + 1, Object.fromEntries(Array.from({ length: m }, (_, k) => [i - m + 1 + k, 'found'])), {}, { pointers: { i }, arrays: row(i - m + 1) }) });
        j = full[m - 1];
      } else {
        t.step({ line: 'match', message: `text[${i}] = '${text[i]}' = pattern[${j - 1}]: ${j} character${j === 1 ? '' : 's'} matched.`, vars: { i, j, phase: 'search', matches: [...matches] }, state: tape(text, pattern, i - j + 1, Object.fromEntries(Array.from({ length: j }, (_, k) => [i - j + 1 + k, 'found'])), {}, { pointers: { i }, arrays: row(i - j + 1) }) });
      }
    } else {
      t.step({ line: 'advance', message: `text[${i}] = '${text[i]}' ≠ pattern[0] = '${pattern[0]}': nothing matched, move on.`, vars: { i, j: 0, phase: 'search', matches: [...matches] }, state: tape(text, pattern, i, { [i]: 'compare' }, { 0: 'compare' }, { pointers: { i }, arrays: row(i) }) });
    }
  }
  t.step({ line: 'done', message: matches.length ? `Found at ${matches.length === 1 ? 'index' : 'indices'} ${matches.join(', ')} with one pass over the text.` : `"${pattern}" does not occur; the text was read once.`, vars: { matches: [...matches], lps: full }, state: tape(text, pattern, Math.max(0, n - m), Object.fromEntries(matches.flatMap((s) => Array.from({ length: m }, (_, k) => [s + k, 'found'])))) });
  return t.steps;
}

// ── Rabin–Karp (base 256, modulus 101) ──────────────────────────────────────
export const RK_BASE = 256;
export const RK_MOD = 101;
export function traceRabinKarp(text, pattern, mod = RK_MOD) {
  const n = text.length; const m = pattern.length;
  const t = createTrace({ 'hash comparisons': 0, 'character checks': 0 });
  const code = (c) => c.codePointAt(0);
  let h = 1;
  for (let k = 0; k < m - 1; k++) h = (h * RK_BASE) % mod;
  let hp = 0; let hw = 0;
  for (let k = 0; k < m; k++) { hp = (hp * RK_BASE + code(pattern[k])) % mod; hw = (hw * RK_BASE + code(text[k])) % mod; }
  const matches = [];
  let spurious = 0;
  t.step({ line: 'init', message: `Hash the pattern and the first window as numbers in base ${RK_BASE}, modulo ${mod}: hash("${pattern}") = ${hp}, hash("${text.slice(0, m)}") = ${hw}.`, vars: { hp, hw }, state: tape(text, pattern, 0, Object.fromEntries(Array.from({ length: m }, (_, k) => [k, 'active'])), {}, { note: `pattern hash ${hp}` }) });
  for (let s = 0; s + m <= n; s++) {
    t.count('hash comparisons');
    const win = Object.fromEntries(Array.from({ length: m }, (_, k) => [s + k, 'active']));
    if (hw !== hp) {
      t.step({ line: 'skip', message: `Shift ${s}: window "${text.slice(s, s + m)}" has hash ${hw} ≠ ${hp} — it cannot match, no characters compared.`, vars: { s, hw, hp, matches: [...matches] }, state: tape(text, pattern, s, win, {}, { note: `pattern hash ${hp}, window hash ${hw}` }) });
    } else {
      let j = 0;
      while (j < m) { t.count('character checks'); if (text[s + j] !== pattern[j]) break; j++; }
      if (j === m) {
        matches.push(s);
        t.step({ line: 'verify-match', message: `Shift ${s}: hashes equal (${hw}); checking the characters confirms a real match at index ${s}.`, vars: { s, hw, matches: [...matches] }, state: tape(text, pattern, s, Object.fromEntries(Array.from({ length: m }, (_, k) => [s + k, 'found'])), {}, { note: `pattern hash ${hp}, window hash ${hw}` }) });
      } else {
        spurious += 1;
        t.step({ line: 'spurious', message: `Shift ${s}: hashes equal (${hw}) but "${text.slice(s, s + m)}" ≠ "${pattern}" — a spurious hit (collision). That is why the characters must be checked.`, vars: { s, hw, matches: [...matches] }, state: tape(text, pattern, s, { ...win, [s + j]: 'compare' }, { [j]: 'compare' }, { note: `pattern hash ${hp}, window hash ${hw}` }) });
      }
    }
    if (s + m < n) {
      const old = hw;
      hw = ((hw - code(text[s]) * h % mod + mod) * RK_BASE + code(text[s + m])) % mod;
      t.step({ line: 'roll', message: `Roll the hash in O(1): remove '${text[s]}', shift, add '${text[s + m]}': ${old} → ${hw}.`, vars: { s: s + 1, hw }, state: tape(text, pattern, s + 1, Object.fromEntries(Array.from({ length: m }, (_, k) => [s + 1 + k, 'active'])), {}, { note: `pattern hash ${hp}, window hash ${hw}` }) });
    }
  }
  t.step({ line: 'done', message: `${matches.length ? `Matches at ${matches.join(', ')}` : 'No match'}; ${spurious} spurious hit${spurious === 1 ? '' : 's'}.`, vars: { matches: [...matches], spurious }, state: tape(text, pattern, Math.max(0, n - m), Object.fromEntries(matches.flatMap((s) => Array.from({ length: m }, (_, k) => [s + k, 'found'])))) });
  return t.steps;
}

// ── Z-algorithm on pattern + '$' + text ─────────────────────────────────────
export function traceZ(text, pattern) {
  const s = `${pattern}$${text}`;
  const L = s.length; const m = pattern.length;
  const z = Array(L).fill(null);
  z[0] = 0;
  const t = createTrace({ 'character comparisons': 0 });
  const st = (marks = {}, pointers = {}) => ({ chars: [...s], label: 'pattern + $ + text', marks, pointers, arrays: [{ label: 'Z (length of the longest prefix match starting here)', values: [...z] }] });
  t.step({ line: 'init', message: `Z[i] = how many characters starting at i match the beginning of "${s}". Wherever Z[i] = ${m} (the pattern length), the pattern occurs.`, vars: {}, state: st() });
  let l = 0; let r = 0;
  const matches = [];
  for (let i = 1; i < L; i++) {
    let k = 0;
    let reused = false;
    const boxL = l; const boxR = r;
    if (i < r) { k = Math.min(r - i, z[i - l]); reused = true; }
    const start = k;
    while (i + k < L) { t.count('character comparisons'); if (s[k] !== s[i + k]) break; k++; }
    z[i] = k;
    if (i + k > r) { l = i; r = i + k; }
    const marks = Object.fromEntries(Array.from({ length: k }, (_, q) => [i + q, 'found']));
    if (k === m && i > m) matches.push(i - m - 1);
    const found = k === m && i > m ? ` = pattern length → occurrence at text index ${i - m - 1}` : '';
    t.step({ line: reused ? 'reuse' : 'extend', message: reused
      ? `i = ${i} lies inside the box [${boxL}, ${boxR}) that matches the start, so min(${boxR} − ${i}, Z[${i - boxL}]) = ${start} characters already match; compare from there. Z[${i}] = ${k}${found}.`
      : `i = ${i} is outside any known match: compare from scratch. Z[${i}] = ${k}${found}.`, vars: { i, z: k, reused, start, matches: [...matches] }, state: st({ ...marks, [i]: k ? 'found' : 'compare' }, { i, l, r: r - 1 }) });
  }
  t.step({ line: 'done', message: matches.length ? `Z equals ${m} at text ${matches.length === 1 ? 'index' : 'indices'} ${matches.join(', ')}: those are the occurrences.` : `No Z value reaches ${m}: "${pattern}" does not occur.`, vars: { matches: [...matches], z: [...z] }, state: st() });
  return t.steps;
}
