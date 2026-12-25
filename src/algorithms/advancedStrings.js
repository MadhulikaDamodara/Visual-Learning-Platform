import { createTrace } from '../engine/trace';

/* Advanced strings (DSA advanced phase, milestone B). */

// ── Manacher ────────────────────────────────────────────────────────────────
export function traceManacher(s) {
  const T = ['^', '#', ...[...s].flatMap((c) => [c, '#']), '$'];
  const P = Array(T.length).fill(0);
  let C = 0; let R = 0;
  const t = createTrace({ 'character comparisons': 0 });
  const st = (i = null, marks = {}) => ({ chars: T.slice(1, -1), label: 'transformed (# between characters)', marks, pointers: i === null ? {} : { i: i - 1, C: C - 1, R: R - 1 }, arrays: [{ label: 'P[i] = palindrome radius', values: P.slice(1, -1).map((p, k) => (k + 1 <= (i ?? T.length) ? p : null)) }] });
  t.step({ line: 'init', message: `Put # between characters so every palindrome has odd length in "${T.slice(1, -1).join('')}". P[i] = radius of the longest palindrome centred at i.`, vars: {}, state: st() });
  let bestLen = 0; let bestCenter = 0;
  for (let i = 1; i < T.length - 1; i++) {
    const mirror = 2 * C - i;
    const prevC = C; const prevR = R;
    let start = 0;
    if (i < R) start = Math.min(R - i, P[mirror]);
    P[i] = start;
    while (T[i + P[i] + 1] === T[i - P[i] - 1]) { P[i]++; t.count('character comparisons'); }
    t.count('character comparisons');
    const reused = i < R;
    if (i + P[i] > R) { C = i; R = i + P[i]; }
    if (P[i] > bestLen) { bestLen = P[i]; bestCenter = i; }
    if (T[i] === '#' && P[i] === 0) continue;   // trivial gap positions are not shown
    t.step({ line: reused ? 'mirror' : 'expand', message: reused ? `i = ${i - 1} lies inside the palindrome centred at ${prevC - 1} that reaches ${prevR - 1}: its mirror ${mirror - 1} gives at least ${start}; expand from there → P = ${P[i]}.` : `i = ${i - 1} is outside the rightmost palindrome: expand from 0 → P = ${P[i]}.`, vars: { i: i - 1, P: P[i], start, reused }, state: st(i, Object.fromEntries(Array.from({ length: 2 * P[i] + 1 }, (_, k) => [i - P[i] - 1 + k, 'found']))) });
  }
  const startIdx = (bestCenter - 1 - bestLen) / 2;
  const longest = s.slice(startIdx, startIdx + bestLen);
  t.step({ line: 'done', message: `The largest radius is ${bestLen}: the longest palindromic substring is "${longest}" (length ${bestLen}). Every comparison either extends R or ends a step, so the total is O(n).`, vars: { longest, length: bestLen }, state: st(null, Object.fromEntries(Array.from({ length: 2 * bestLen + 1 }, (_, k) => [bestCenter - bestLen - 1 + k, 'found']))) });
  return t.steps;
}

// ── Suffix array (prefix doubling) + LCP (Kasai) ────────────────────────────
export function traceSuffixArray(s) {
  const n = s.length;
  let rank = [...s].map((c) => c.charCodeAt(0));
  let sa = Array.from({ length: n }, (_, i) => i);
  const t = createTrace({ rounds: 0 });
  const table = (marks = {}, lcp = null) => ({ table: sa.map((i, k) => [String(i), s.slice(i), String(rank[i]), lcp ? (k === 0 ? '–' : String(lcp[k])) : '']), rowLabels: sa.map((_, k) => String(k)), colLabels: ['start', 'suffix', 'rank', 'LCP with previous'], marks, caption: `suffixes of "${s}" in the current order` });
  t.step({ line: 'init', message: `Start with each suffix ranked by its first character.`, vars: {}, state: table() });
  for (let k = 1; ; k <<= 1) {
    const key = (i) => [rank[i], i + k < n ? rank[i + k] : -1];
    sa.sort((a, b) => { const x = key(a); const y = key(b); return x[0] - y[0] || x[1] - y[1]; });
    const next = Array(n); next[sa[0]] = 0;
    for (let j = 1; j < n; j++) { const a = key(sa[j - 1]); const b = key(sa[j]); next[sa[j]] = next[sa[j - 1]] + (a[0] !== b[0] || a[1] !== b[1] ? 1 : 0); }
    rank = next; t.count('rounds');
    t.step({ line: 'double', message: `Round ${t.counters.rounds}: sort by the pair (rank of the first ${k} character${k === 1 ? '' : 's'}, rank of the next ${k}). Now the first ${2 * k} characters decide the order.${rank[sa[n - 1]] === n - 1 ? ' All ranks are distinct — the order is final.' : ''}`, vars: { k, sa: [...sa] }, state: table() });
    if (rank[sa[n - 1]] === n - 1) break;
  }
  const lcp = Array(n).fill(0); let h = 0;
  for (let i = 0; i < n; i++) {
    if (rank[i] > 0) { const j = sa[rank[i] - 1]; while (i + h < n && j + h < n && s[i + h] === s[j + h]) h++; lcp[rank[i]] = h; if (h > 0) h--; } else h = 0;
  }
  t.step({ line: 'lcp', message: `Kasai: the longest common prefix of each suffix with the one before it in sorted order, in O(n) total (h drops by at most 1 per step).`, vars: { lcp: [...lcp] }, state: table(Object.fromEntries(lcp.map((x, k) => [`${k},3`, x > 0 ? 'found' : undefined]).filter(([, m]) => m)), lcp) });
  const maxL = Math.max(0, ...lcp);
  const at = lcp.indexOf(maxL);
  t.step({ line: 'done', message: `Suffix array [${sa.join(', ')}]. ${maxL ? `The longest repeated substring is "${s.slice(sa[at], sa[at] + maxL)}" (largest LCP = ${maxL}).` : 'No substring repeats.'}`, vars: { sa: [...sa], lcp: [...lcp], repeated: maxL ? s.slice(sa[at], sa[at] + maxL) : '' }, state: table({}, lcp) });
  return t.steps;
}

// ── Suffix tree (naive compressed insertion of every suffix) ────────────────
export function traceSuffixTree(text, pattern) {
  const s = `${text}$`;
  const nodes = [{ id: 0, parent: -1, label: '', children: new Map(), leaf: null }];
  const t = createTrace({ 'characters compared': 0 });
  const st = (marks = {}) => ({ parent: nodes.map((x) => x.parent), labels: Object.fromEntries(nodes.map((x) => [x.id, x.id === 0 ? 'root' : x.label[0]])), subs: Object.fromEntries(nodes.map((x) => [x.id, x.id === 0 ? '' : `${x.label}${x.leaf !== null ? ` [${x.leaf}]` : ''}`])), marks, label: `Suffix tree of "${s}"` });
  t.step({ line: 'init', message: `Insert every suffix of "${s}" into a trie whose chains of single children are compressed into one edge (the $ makes every suffix end at its own leaf).`, vars: {}, state: st() });
  for (let i = 0; i < s.length; i++) {
    let node = nodes[0]; let k = i; let action;
    for (;;) {
      const child = node.children.get(s[k]);
      if (!child) {
        const leaf = { id: nodes.length, parent: node.id, label: s.slice(k), children: new Map(), leaf: i };
        nodes.push(leaf); node.children.set(s[k], leaf);
        action = `new leaf "${leaf.label}"`; break;
      }
      let m = 0;
      while (m < child.label.length && s[k + m] === child.label[m]) { m++; t.count('characters compared'); }
      if (m === child.label.length) { node = child; k += m; continue; }
      const mid = { id: nodes.length, parent: node.id, label: child.label.slice(0, m), children: new Map(), leaf: null };
      nodes.push(mid); node.children.set(s[k], mid);
      child.label = child.label.slice(m); child.parent = mid.id; mid.children.set(child.label[0], child);
      const leaf = { id: nodes.length, parent: mid.id, label: s.slice(k + m), children: new Map(), leaf: i };
      nodes.push(leaf); mid.children.set(leaf.label[0], leaf);
      action = `split the edge after "${mid.label}" and add leaf "${leaf.label}"`; break;
    }
    t.step({ line: action.startsWith('split') ? 'split' : 'leaf', message: `Suffix ${i} "${s.slice(i)}": follow matching edges from the root, then ${action}.`, vars: { i, nodes: nodes.length }, state: st({ [nodes.length - 1]: 'found' }) });
  }
  // query: walk the pattern, count leaves below
  let node = nodes[0]; let k = 0; let ok = true; const path = [0];
  while (k < pattern.length) {
    const child = node.children.get(pattern[k]);
    if (!child) { ok = false; break; }
    let m = 0;
    while (m < child.label.length && k + m < pattern.length) { t.count('characters compared'); if (child.label[m] !== pattern[k + m]) { ok = false; break; } m++; }
    if (!ok) break;
    k += m; node = child; path.push(child.id);
  }
  const leavesBelow = (x) => (x.children.size === 0 ? [x.leaf] : [...x.children.values()].flatMap(leavesBelow));
  const positions = ok ? leavesBelow(node).sort((a, b) => a - b) : [];
  t.step({ line: 'query', message: ok ? `Search "${pattern}": follow it from the root in O(m). Every leaf below the stopping point is an occurrence: positions ${positions.join(', ')} (${positions.length}).` : `Search "${pattern}": the walk falls off the tree — no occurrence.`, vars: { positions }, state: st(Object.fromEntries(path.map((id) => [id, 'active']))) });
  t.step({ line: 'done', message: `${nodes.filter((x) => x.leaf !== null).length} leaves (one per suffix), ${nodes.length - 1 - nodes.filter((x) => x.leaf !== null).length} internal nodes besides the root. Built naively in O(n²); Ukkonen’s algorithm builds the same tree in O(n).`, vars: { positions, leaves: nodes.filter((x) => x.leaf !== null).length, nodes: nodes.length }, state: st() });
  return t.steps;
}
