import { Link, useSearchParams } from 'react-router-dom';
import { useProgress } from '../context/ProgressContext';
import CodeExercise from '../exercises/CodeExercise';
import { DIFFICULTY_LABELS, EXERCISES, getExercise, questionIdFor } from '../exercises';
import { getLesson } from '../lessons';

/** All coding exercises (Phase 6), with the student's latest result for each. */
export default function ExercisesPage() {
  const [params, setParams] = useSearchParams();
  const { latestAnswer } = useProgress();
  const open = getExercise(params.get('e') ?? '');
  const latest = (e) => latestAnswer(e.lessonKey, questionIdFor(e));

  return (
    <div className="container page">
      <header>
        <h1>Coding exercises</h1>
        <p className="lead">
          Write a complete program in Python, C++ or Java and check it against tests. Python runs in your browser; C++ and Java need this
          installation's execution server and an account. Results count towards the lesson's mastery.
        </p>
      </header>
      {open ? (
        <>
          <p><Link to="/exercises" onClick={(ev) => { ev.preventDefault(); setParams({}); }}>← All exercises</Link></p>
          <CodeExercise exercise={open} headingLevel={2} />
        </>
      ) : (
        <ul className="exercise-list">
          {EXERCISES.map((e) => {
            const [topicId, subtopicId] = e.lessonKey.split('/');
            const lesson = getLesson(topicId, subtopicId);
            const result = latest(e);
            return (
              <li key={e.id} className="card">
                <h2 className="card-title"><Link to={`/exercises?e=${e.id}`}>{e.title}</Link></h2>
                <p className="small">
                  <span className={`badge diff-${e.difficulty}`}>{DIFFICULTY_LABELS[e.difficulty]}</span>{' '}
                  {result === true && <span className="badge badge-ok">Solved</span>}
                  {result === false && <span className="badge">Not solved yet</span>}
                  {lesson && <> · Lesson: <Link to={`/dsa/${e.lessonKey}?tab=learn`}>{lesson.title}</Link></>}
                  {' '}· {e.tests.length} tests
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
