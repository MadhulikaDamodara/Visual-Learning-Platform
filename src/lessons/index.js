/**
 * Registry of fully interactive lessons (Stage 1).
 * A lesson definition contains: topicId, subtopicId, title, summary,
 * content (10 learning sections), visual (inputs + tracer + view), code,
 * lineNotes and practice(rng). See docs for the full schema.
 *
 * `practice(rng)` builds one practice session. With a seeded `rng` (see
 * practice/generators.js) generated questions use random inputs (ED-01);
 * without one they use the authored inputs. Predict-next hints are filled in here
 * from the lesson's own note for the current code line (ED-03).
 */
import { fillLine, lineHint } from '../practice/generators';
import FILL_BANK from '../practice/fillLineBank.json';
import { COMPLEXITY } from './complexity';
import sorting from './sorting';
import searching from './searching';
import arrays from './arrays';
import stack from './stack';
import queue from './queue';
import linkedList from './linkedList';
import trees from './trees';
import graphs from './graphs';
import dp from './dp';
import hashing from './hashing';
import recursion from './recursion';
import strings from './strings';
import heaps from './heaps';
import greedy from './greedy';
import trie from './trie';
import doublyLinkedList from './doublyLinkedList';
import cycleDetection from './cycleDetection';
import graphAlgorithms from './graphAlgorithms';
import matrixChain from './matrixChain';
import arrayBasics from './arrayBasics';
import primFloyd from './primFloyd';
import networkFlow from './networkFlow';
import binaryTree from './binaryTree';
import stringOperations from './stringOperations';
import advancedDp from './advancedDp';
import greedyMore from './greedyMore';
import stringMatching from './stringMatching';
import bits from './bits';
import graphBasics from './graphBasics';
import rangeTrees from './rangeTrees';
import stackQueueApps from './stackQueueApps';
import batch3i from './batch3i';
import advancedTrees from './advancedTrees';
import advancedGraphs from './advancedGraphs';
import advancedStrings from './advancedStrings';
import geometryDp from './geometryDp';
import matchingNp from './matchingNp';
import npComplete from './npComplete';
import advancedDs from './advancedDs';
import advancedTechniques from './advancedTechniques';

function withLineHints(lesson) {
  const build = lesson.practice;
  return {
    ...lesson,
    visual: { ...lesson.visual, complexity: COMPLEXITY[`${lesson.topicId}/${lesson.subtopicId}`] },
    practice: (rng) => {
      const questions = build(rng).map(({ hintLine, ...q }) => {
        const note = hintLine && lesson.lineNotes[hintLine];
        return note ? { ...q, hint: lineHint(note) } : q;
      });
      // A "fill in the missing line" exercise where the bank has verified lines (AU-09).
      const key = `${lesson.topicId}/${lesson.subtopicId}`;
      const fill = fillLine({ id: `${lesson.topicId}-${lesson.subtopicId}-fill`, code: lesson.code.python, entries: FILL_BANK[key], lineNotes: lesson.lineNotes, rng });
      return fill ? [...questions, fill] : questions;
    },
  };
}

export const LESSONS = [...arrayBasics, ...sorting, ...searching, ...arrays, ...stack, ...queue, ...linkedList, ...trees, ...graphs, ...dp, ...hashing, ...recursion, ...strings, ...heaps, ...greedy, ...trie, ...doublyLinkedList, ...cycleDetection, ...graphAlgorithms, ...matrixChain, ...primFloyd, ...networkFlow, ...binaryTree, ...stringOperations, ...advancedDp, ...greedyMore, ...stringMatching, ...bits, ...graphBasics, ...rangeTrees, ...stackQueueApps, ...batch3i, ...advancedTrees, ...advancedGraphs, ...advancedStrings, ...geometryDp, ...matchingNp, ...npComplete, ...advancedDs, ...advancedTechniques].map(withLineHints);

export const lessonKey = (topicId, subtopicId) => `${topicId}/${subtopicId}`;

const BY_KEY = new Map(LESSONS.map((l) => [lessonKey(l.topicId, l.subtopicId), l]));

export function getLesson(topicId, subtopicId) {
  return BY_KEY.get(lessonKey(topicId, subtopicId)) ?? null;
}
