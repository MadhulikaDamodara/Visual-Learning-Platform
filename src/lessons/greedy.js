import { traceActivitySelection } from '../algorithms/greedy';
import { IntervalView } from '../engine/views/StructureViews';
import { intervalsField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const randomIntervals = (r, n = 6) => Array.from({ length: n }, () => { const s = randInt(r, 0, 10); return [s, s + randInt(r, 1, 5)]; });
const label = (list) => list.map(([s, e], i) => `A${i + 1}=${s}-${e}`).join(', ');
function activityMisconceptions({ next }) {
  const { id, start, lastEnd } = next.vars;
  const out = [];
  if (next.line === 'take') out.push(`${id} starts at ${start} < ${lastEnd}: it overlaps the last chosen activity — skip it.`);
  if (next.line === 'skip') out.push(`${id} starts at ${start} ≥ ${lastEnd} (the last chosen finish): compatible — take it. New last finish: ${start + 1}.`);
  out.push(`${id} starts at ${start} ≥ ${start} (the last chosen finish): compatible — take it. New last finish: ${lastEnd}.`); // compares with its own start
  return out;
}

export const activitySelection = {
  topicId: 'greedy',
  subtopicId: 'activity-selection',
  title: 'Activity Selection',
  summary: 'Fit as many non-overlapping activities as possible by always choosing the one that finishes first.',
  content: {
    introduction: `You have activities, each with a start and a finish time, and one room. Two activities are **compatible** if one finishes before (or exactly when) the other starts. Choose the **largest** set of compatible activities.

A **greedy algorithm** makes the locally best choice and never reconsiders it. Here the right greedy rule is: **sort by finishing time, then take every activity that starts after the last one you took finishes.**

Why it is optimal (**exchange argument**): some optimal solution starts with *some* activity; replacing it by the activity that finishes earliest still leaves room for everything else, so there is always an optimal solution that agrees with the greedy choice — and the same argument repeats on what is left.`,
    motivation: 'Greedy algorithms are fast and simple, but only correct when a proof like the exchange argument exists. Activity selection is the standard first example — and a good warning: "shortest first" or "earliest start first" look reasonable and are wrong.',
    realWorld: ['Booking a meeting room or a lecture hall', 'Scheduling jobs on a single machine', 'Selecting non-overlapping advertisement slots', 'Interval scheduling in operating systems and networks', 'Planning a day with the most appointments'],
    concepts: ['Greedy choice', 'Compatible (non-overlapping) intervals', 'Sort by finishing time', 'Exchange argument (proof of optimality)', 'Counter-examples to wrong greedy rules', 'O(n log n)'],
    howItWorks: ['Sort the activities by finishing time.', 'Take the first one (it finishes earliest).', 'For each next activity: if it starts at or after the last chosen finish, take it; otherwise skip it.', 'The taken activities are a maximum compatible set.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n log n)', note: 'Sorting dominates; the selection pass is O(n).' },
        { label: 'Selection pass', value: 'O(n)', note: 'n − 1 comparisons after the first pick.' },
        { label: 'Space', value: 'O(n)', note: 'The sorted list (O(1) extra if sorted in place).' },
      ],
      properties: ['Greedy', 'Provably optimal (exchange argument)', 'Maximises the count, not the total time'],
    },
    advantages: ['Simple and fast', 'Provably optimal for the maximum number of activities', 'Easy to implement once sorted'],
    limitations: ['Maximises the NUMBER of activities, not total duration or value (weighted versions need DP)', 'Only one room/resource (several rooms need a different greedy)', 'The rule must be finishing time — other natural rules fail'],
    mistakes: [
      { mistake: 'Sorting by start time or by duration.', fix: 'Counter-examples exist for both; only earliest finish is always optimal.' },
      { mistake: 'Comparing with the previous activity in sorted order instead of the last CHOSEN one.', fix: 'Skipped activities do not occupy the room.' },
      { mistake: 'Treating touching intervals as overlapping.', fix: '[1, 3) and [3, 5) are compatible: one finishes exactly when the other starts.' },
    ],
  },
  visual: {
    fields: [intervalsField('intervals', 'Activities (start-finish)', { maxItems: 8, maxTime: 24 })],
    defaults: { intervals: [[1, 4], [3, 5], [0, 6], [5, 7], [3, 9], [5, 9], [6, 10], [8, 11]] },
    presets: [
      { label: 'Textbook example', input: { intervals: [[1, 4], [3, 5], [0, 6], [5, 7], [3, 9], [5, 9], [6, 10], [8, 11]] } },
      { label: '"Shortest first" fails', input: { intervals: [[0, 5], [4, 7], [6, 11]] } },
      { label: '"Earliest start" fails', input: { intervals: [[0, 10], [1, 2], [3, 4], [5, 6]] } },
      { label: 'Touching intervals', input: { intervals: [[1, 3], [3, 5], [5, 7], [2, 6]] } },
    ],
    random: () => ({ intervals: randomIntervals(Math.random) }),
    trace: ({ intervals }) => traceActivitySelection(intervals),
    View: IntervalView,
    legend: [{ mark: 'found', label: 'Chosen' }, { mark: 'skip', label: 'Skipped (overlaps)' }],
  },
  code: {
    pseudo: `function selectActivities(A)
  sort A by finishing time                           //@sort
  chosen ← [A[1]]; last ← A[1].finish                //@first
  for i ← 2 to n do
    if A[i].start ≥ last then
      chosen.append(A[i]); last ← A[i].finish        //@take
    else skip A[i]                                   //@skip
  return chosen                                      //@done`,
    python: `def select_activities(activities):
    acts = sorted(activities, key=lambda a: (a[1], a[0]))   #@sort
    chosen = [acts[0]]                                  #@first
    last = acts[0][1]
    for start, finish in acts[1:]:
        if start >= last:
            chosen.append((start, finish))              #@take
            last = finish
        # else: overlaps the last chosen activity       #@skip
    return chosen                                       #@done


print(select_activities([(1, 4), (3, 5), (0, 6), (5, 7), (3, 9), (5, 9), (6, 10), (8, 11)]))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

vector<pair<int, int>> selectActivities(vector<pair<int, int>> acts) {
    sort(acts.begin(), acts.end(), [](auto& a, auto& b) {
        return a.second != b.second ? a.second < b.second : a.first < b.first; });   //@sort
    vector<pair<int, int>> chosen = {acts[0]};                        //@first
    int last = acts[0].second;
    for (size_t i = 1; i < acts.size(); i++) {
        if (acts[i].first >= last) {
            chosen.push_back(acts[i]);                                //@take
            last = acts[i].second;
        }                                                             //@skip
    }
    return chosen;                                                    //@done
}

int main() {
    for (auto [s, f] : selectActivities({{1, 4}, {3, 5}, {0, 6}, {5, 7}, {3, 9}, {5, 9}, {6, 10}, {8, 11}}))
        cout << "[" << s << "," << f << ") ";
    cout << endl;
}`,
    java: `import java.util.*;

public class ActivitySelection {
    static List<int[]> select(int[][] acts) {
        int[][] a = acts.clone();
        Arrays.sort(a, (x, y) -> x[1] != y[1] ? x[1] - y[1] : x[0] - y[0]);   //@sort
        List<int[]> chosen = new ArrayList<>(List.of(a[0]));              //@first
        int last = a[0][1];
        for (int i = 1; i < a.length; i++) {
            if (a[i][0] >= last) {
                chosen.add(a[i]);                                         //@take
                last = a[i][1];
            }                                                             //@skip
        }
        return chosen;                                                    //@done
    }

    public static void main(String[] args) {
        int[][] acts = {{1, 4}, {3, 5}, {0, 6}, {5, 7}, {3, 9}, {5, 9}, {6, 10}, {8, 11}};
        StringBuilder out = new StringBuilder();
        for (int[] x : select(acts)) out.append("[").append(x[0]).append(",").append(x[1]).append(") ");
        System.out.println(out.toString().trim());
    }
}`,
  },
  lineNotes: {
    sort: 'Ordering by finishing time is the greedy key: the earliest finisher leaves the most room.',
    first: 'The activity that finishes first is always part of some optimal answer.',
    take: 'It starts no earlier than the last chosen finish, so it fits; the room is now busy until it ends.',
    skip: 'It starts before the last chosen activity ends, so the two cannot both be held.',
    done: 'The chosen set is a largest possible set of compatible activities.',
  },
  predict: { misconceptions: activityMisconceptions },
  practice: (rng) => [
    { id: 'act-mcq-1', type: 'mcq', prompt: 'Which greedy rule always maximises the number of activities?', options: ['Shortest activity first', 'Earliest start first', 'Earliest finish first', 'Fewest overlaps first'], answer: 2, explanation: 'Earliest finish leaves the most time for the rest; the exchange argument proves it. The others have counter-examples (try the presets).', hint: 'Which choice leaves the room free soonest?' },
    { id: 'act-mcq-2', type: 'mcq', prompt: 'Activities 0-5, 4-7, 6-11. "Shortest first" picks 4-7 and then nothing else fits. How many can actually be scheduled?', options: ['1', '2', '3', '0'], answer: 1, explanation: '0-5 and 6-11 are compatible — 2 activities. Earliest-finish-first finds them.', hint: 'Run the "Shortest first fails" preset.', check: () => traceActivitySelection([[0, 5], [4, 7], [6, 11]]).at(-1).vars.count === 2 },
    { id: 'act-mcq-3', type: 'mcq', prompt: 'Are [1, 3) and [3, 5) compatible?', options: ['Yes — one finishes exactly when the other starts', 'No — they share time 3', 'Only if sorted by start', 'Only in the weighted version'], answer: 0, explanation: 'With half-open intervals the first ends at 3 and the second begins at 3, so they do not overlap (the code tests start ≥ last finish).', hint: 'Look at the comparison in the code: >= or >?' },
    traceState({
      id: 'act-trace-1', trace: (i) => traceActivitySelection(i.intervals), input: { intervals: [[1, 3], [2, 5], [4, 7], [1, 8], [6, 9]] }, rng,
      randomInput: (r) => ({ intervals: randomIntervals(r, 6) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.chosen.map((id) => Number(id.slice(1))),
      prompt: (i) => `Activities ${label(i.intervals)}. Type the numbers of the activities earliest-finish-first chooses (e.g. 1, 3, 5), in the order they are chosen.`,
      explanation: (i) => `Chosen: ${traceActivitySelection(i.intervals).at(-1).vars.chosen.join(', ')}.`,
      hint: 'Sort by finish time; take an activity if it starts at or after the last chosen finish.',
    }),
    predictNext({
      id: 'act-next-1', trace: (i) => traceActivitySelection(i.intervals), input: { intervals: [[1, 4], [3, 5], [0, 6], [5, 7], [8, 9]] }, rng,
      randomInput: (r) => ({ intervals: randomIntervals(r, 6) }),
      inputLabel: (i) => `activities ${label(i.intervals)}`,
      stateLabel: (cur) => `Sorted by finish: ${cur.state.items.map((a) => `${a.id}(${a.start}-${a.end})`).join(', ')}; chosen so far: ${cur.state.lists[0].items.join(', ') || 'none'}.`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 1 && ['take', 'skip'].includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: activityMisconceptions,
    }),
    { id: 'act-err-1', type: 'find-error', prompt: 'This selection sometimes returns too few activities. Which line is wrong?', code: `acts = sorted(activities, key=lambda a: a[0])
chosen = [acts[0]]
last = acts[0][1]
for start, finish in acts[1:]:
    if start >= last:
        chosen.append((start, finish))
        last = finish`, options: ['acts = sorted(activities, key=lambda a: a[0])', 'chosen = [acts[0]]', 'if start >= last:', 'last = finish'], answer: 0, explanation: 'Sorting by START time picks [0, 10) first in "0-10, 1-2, 3-4, 5-6" and blocks everything. Sort by finishing time (a[1]).', hint: 'Which key makes the greedy choice optimal?' },
  ],
};

export default [activitySelection];
