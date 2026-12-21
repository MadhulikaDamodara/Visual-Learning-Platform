/**
 * Registry of fully interactive lessons (Stage 1).
 * A lesson definition contains: topicId, subtopicId, title, summary,
 * content (10 learning sections), visual (inputs + tracer + view), code,
 * lineNotes and practice(). See docs for the full schema.
 */
import sorting from './sorting';
import searching from './searching';
import arrays from './arrays';
import stack from './stack';
import queue from './queue';
import linkedList from './linkedList';
import trees from './trees';
import graphs from './graphs';
import dp from './dp';

export const LESSONS = [...sorting, ...searching, ...arrays, ...stack, ...queue, ...linkedList, ...trees, ...graphs, ...dp];

export const lessonKey = (topicId, subtopicId) => `${topicId}/${subtopicId}`;

const BY_KEY = new Map(LESSONS.map((l) => [lessonKey(l.topicId, l.subtopicId), l]));

export function getLesson(topicId, subtopicId) {
  return BY_KEY.get(lessonKey(topicId, subtopicId)) ?? null;
}
