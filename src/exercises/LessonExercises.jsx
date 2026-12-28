import CodeExercise from './CodeExercise';
import { exercisesForLesson } from './index';

/** The coding exercise(s) of one lesson, shown under its Practice tab. */
export default function LessonExercises({ lessonKey }) {
  const list = exercisesForLesson(lessonKey);
  if (!list.length) return null;
  return (
    <section className="lesson-exercises" aria-label="Coding exercise">
      <h2>Write the code yourself</h2>
      {list.map((e) => <CodeExercise key={e.id} exercise={e} headingLevel={3} />)}
    </section>
  );
}
