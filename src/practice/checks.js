/**
 * Helpers for `check()` functions on hand-written questions (Stage 1 audit ED-08).
 * A check recomputes a question's answer from the real tracers (often over every
 * permutation of a small input), so a wrong answer key fails `npm test`.
 */
export function permutations(items) {
  if (items.length <= 1) return [items];
  return items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((p) => [x, ...p]));
}

export const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const treeHeight = (n) => (n ? 1 + Math.max(treeHeight(n.left), treeHeight(n.right)) : 0);

/** Comparisons made when merging two sorted arrays (independent of the tracers). */
export function mergeComparisons(left, right) {
  let i = 0;
  let j = 0;
  let c = 0;
  while (i < left.length && j < right.length) { c++; if (left[i] <= right[j]) i++; else j++; }
  return c;
}
