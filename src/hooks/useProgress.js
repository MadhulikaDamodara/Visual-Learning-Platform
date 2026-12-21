import { useState, useEffect } from 'react';
const KEY = 'visualcs_progress';
export function useProgress() {
  const [progress, setProgress] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; }
    catch { return {}; }
  });
  const mark = (topicId, subtopicId) => {
    const k = `${topicId}/${subtopicId}`;
    const next = { ...progress, [k]: true };
    setProgress(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };
  const isDone = (topicId, subtopicId) => !!progress[`${topicId}/${subtopicId}`];
  const countDone = (topicId, subtopics) =>
    subtopics.filter(s => isDone(topicId, s.id)).length;
  const clearAll = () => { setProgress({}); localStorage.removeItem(KEY); };
  return { progress, mark, isDone, countDone, clearAll };
}
