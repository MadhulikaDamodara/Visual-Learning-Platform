/**
 * Coding exercises (Phase 6). Data in exercises.json (versioned, shared with backend tests).
 * Reference solutions are NOT here: they live in backend/tests/exercise_solutions/.
 */
import data from './exercises.json';

export const EXERCISES = data.exercises;
export const getExercise = (id) => EXERCISES.find((e) => e.id === id) ?? null;
export const exercisesForLesson = (lessonKey) => EXERCISES.filter((e) => e.lessonKey === lessonKey);
/** Practice-attempt question id for an exercise (fits the server's question-id rule). */
export const questionIdFor = (exercise) => `exercise/${exercise.id}`;
export const DIFFICULTY_LABELS = { intro: 'Intro', core: 'Core', stretch: 'Stretch' };
