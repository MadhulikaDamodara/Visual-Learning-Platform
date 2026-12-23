/**
 * The catalogue the UI shows: the curriculum outline plus an HONEST status
 * for every subtopic.
 *   interactive — full lesson: learn sections, step-recorded visualization, synced code, practice
 *   reading     — explanation, code and a short quiz from the original prototype; no step visualization yet
 *   covered     — taught inside another lesson (COVERED_BY); links there, never counted twice
 *   planned     — listed in the roadmap only
 */
import { CURRICULUM, LEVELS } from './curriculum';
import { COVERED_BY, INTERACTIVE_KEYS, READING_KEYS } from './lessonKeys';

const INTERACTIVE = new Set(INTERACTIVE_KEYS);
const READING = new Set(READING_KEYS);
export const lessonKey = (topicId, subtopicId) => `${topicId}/${subtopicId}`;

export { CURRICULUM, LEVELS };
export const LEVEL_ORDER = ['beginner', 'intermediate', 'advanced', 'competitive'];

export const STATUS_LABELS = {
  interactive: 'Interactive',
  reading: 'Reading',
  covered: 'Covered',
  planned: 'Planned',
};

export function lessonStatus(topicId, subtopicId) {
  const key = lessonKey(topicId, subtopicId);
  if (INTERACTIVE.has(key)) return 'interactive';
  if (READING.has(key)) return 'reading';
  if (COVERED_BY[key]) return 'covered';
  return 'planned';
}

export function getTopic(topicId) {
  return CURRICULUM.find((t) => t.id === topicId) ?? null;
}

export function getSubtopic(topicId, subtopicId) {
  return getTopic(topicId)?.subtopics.find((s) => s.id === subtopicId) ?? null;
}

/** Counts per status across the whole curriculum (used for honest headline numbers). */
export function catalogStats() {
  const stats = { topics: CURRICULUM.length, subtopics: 0, interactive: 0, reading: 0, covered: 0, planned: 0 };
  for (const t of CURRICULUM) {
    for (const s of t.subtopics) {
      stats.subtopics++;
      stats[lessonStatus(t.id, s.id)]++;
    }
  }
  return stats;
}

/** True for lessons with their own content (interactive or reading). */
export const hasContent = (status) => status === 'interactive' || status === 'reading';

/** The lesson a "covered" subtopic is taught in, or null. */
export const coveredBy = (key) => COVERED_BY[key] ?? null;

/** Number of lessons with real content (interactive + reading) in a topic. */
export function availableCount(topic) {
  return topic.subtopics.filter((s) => hasContent(lessonStatus(topic.id, s.id))).length;
}

/** Flat list of every lesson that has content, in curriculum order. */
export function availableLessons() {
  const out = [];
  for (const t of CURRICULUM) {
    for (const s of t.subtopics) {
      const status = lessonStatus(t.id, s.id);
      if (hasContent(status)) out.push({ topic: t, subtopic: s, status, key: lessonKey(t.id, s.id) });
    }
  }
  return out;
}

/** Resolves a lesson key ("topic/subtopic") to display info, or null. */
export function describeLesson(key) {
  const [topicId, subtopicId] = String(key).split('/');
  const topic = getTopic(topicId);
  const subtopic = topic?.subtopics.find((s) => s.id === subtopicId);
  if (!topic || !subtopic) return null;
  return { topic, subtopic, key, status: lessonStatus(topicId, subtopicId), path: `/dsa/${topicId}/${subtopicId}` };
}
