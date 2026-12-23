import { createTrace } from '../engine/trace';

/**
 * Activity selection (DSA batch 1): pick the most non-overlapping activities by always taking the
 * one that FINISHES first. State for IntervalView: { items: [{ id, start, end }], marks, lists }.
 * Counter: comparisons (one per activity after the first, = n − 1).
 */
export function traceActivitySelection(intervals) {
  const items = intervals.map(([start, end], i) => ({ id: `A${i + 1}`, start, end }));
  const sorted = [...items].sort((a, b) => a.end - b.end || a.start - b.start);
  const t = createTrace({ comparisons: 0 });
  const marks = {};
  const chosen = [];
  const st = (extra = {}) => ({ items: sorted, marks: { ...marks, ...extra }, lists: [{ label: 'Chosen', items: chosen.map((a) => `${a.id} [${a.start}, ${a.end})`) }] });
  t.step({ line: 'sort', message: `Sort the ${items.length} activities by finishing time: ${sorted.map((a) => `${a.id}(ends ${a.end})`).join(', ')}.`, vars: { n: items.length }, state: st() });
  if (!sorted.length) {
    t.step({ line: 'done', message: 'No activities.', vars: { count: 0 }, state: st() });
    return t.steps;
  }
  chosen.push(sorted[0]);
  marks[sorted[0].id] = 'found';
  t.step({ line: 'first', message: `Take ${sorted[0].id} [${sorted[0].start}, ${sorted[0].end}): it finishes first, leaving the most room for the rest.`, vars: { id: sorted[0].id, lastEnd: sorted[0].end }, state: st() });
  let lastEnd = sorted[0].end;
  for (const a of sorted.slice(1)) {
    t.count('comparisons');
    if (a.start >= lastEnd) {
      chosen.push(a);
      marks[a.id] = 'found';
      t.step({ line: 'take', message: `${a.id} starts at ${a.start} ≥ ${lastEnd} (the last chosen finish): compatible — take it. New last finish: ${a.end}.`, vars: { id: a.id, start: a.start, lastEnd }, state: st({ [a.id]: 'found' }) });
      lastEnd = a.end;
    } else {
      marks[a.id] = 'skip';
      t.step({ line: 'skip', message: `${a.id} starts at ${a.start} < ${lastEnd}: it overlaps the last chosen activity — skip it.`, vars: { id: a.id, start: a.start, lastEnd }, state: st({ [a.id]: 'skip' }) });
    }
  }
  t.step({ line: 'done', message: `${chosen.length} activities: ${chosen.map((a) => a.id).join(', ')}. Earliest-finish-first is optimal: O(n log n) for the sort, then one pass.`, vars: { count: chosen.length, chosen: chosen.map((a) => a.id) }, state: st() });
  return t.steps;
}
