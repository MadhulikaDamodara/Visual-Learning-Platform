import { Link } from 'react-router-dom';
import { Bookmark, CheckCircle2, Clock, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { CURRICULUM, availableLessons, describeLesson, lessonStatus } from '../data/catalog';

/** Pure summary used by the dashboard (unit-tested separately). */
export function summarize({ progress, bookmarks, attempts }) {
  const available = availableLessons();
  const availableKeys = new Set(available.map((l) => l.key));
  const completed = Object.entries(progress).filter(([k, v]) => v.status === 'completed' && availableKeys.has(k)).map(([k]) => k);
  const inProgress = Object.entries(progress).filter(([k, v]) => v.status === 'in_progress' && availableKeys.has(k)).map(([k]) => k);
  const correct = attempts.filter((a) => a.correct).length;
  const byLesson = {};
  for (const a of attempts) {
    const s = (byLesson[a.lessonKey] ??= { total: 0, correct: 0 });
    s.total++;
    if (a.correct) s.correct++;
  }
  const topics = CURRICULUM.map((t) => {
    const keys = t.subtopics.filter((s) => lessonStatus(t.id, s.id) !== 'planned').map((s) => `${t.id}/${s.id}`);
    return { topic: t, available: keys.length, completed: keys.filter((k) => progress[k]?.status === 'completed').length };
  }).filter((x) => x.available > 0);
  return {
    availableCount: available.length,
    completed,
    inProgress,
    bookmarks: Object.keys(bookmarks),
    attempts: attempts.length,
    accuracy: attempts.length ? Math.round((correct / attempts.length) * 100) : null,
    byLesson,
    topics,
  };
}

const fmtDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

function LessonLink({ lessonKey, children }) {
  const info = describeLesson(lessonKey);
  if (!info) return <span className="muted">{lessonKey}</span>;
  return <Link to={info.path}>{children ?? `${info.topic.title} › ${info.subtopic.title}`}</Link>;
}

export default function Dashboard() {
  const { user } = useAuth();
  const progress = useProgress();
  const s = summarize(progress);
  const lastViewed = progress.activity.find((a) => a.event === 'viewed' && describeLesson(a.lessonKey));
  const next = availableLessons().find((l) => progress.statusOf(l.key) !== 'completed');

  return (
    <div className="container page">
      <header className="page-head">
        <h1>{user ? `Welcome back, ${user.display_name}` : 'Your learning dashboard'}</h1>
        {progress.isGuest && (
          <p className="notice" role="note">
            You are learning as a guest — progress is stored in this browser only. <Link to="/register">Create an account</Link> or <Link to="/login">log in</Link> to keep it across devices.
          </p>
        )}
        {progress.syncError && <p className="form-error" role="alert">{progress.syncError}</p>}
      </header>

      <section className="stat-cards" aria-label="Summary">
        <div className="card stat"><CheckCircle2 aria-hidden="true" /><strong>{s.completed.length}<small>/{s.availableCount}</small></strong><span>lessons completed</span></div>
        <div className="card stat"><Clock aria-hidden="true" /><strong>{s.inProgress.length}</strong><span>in progress</span></div>
        <div className="card stat"><Target aria-hidden="true" /><strong>{s.accuracy === null ? '—' : `${s.accuracy}%`}</strong><span>practice accuracy ({s.attempts} answers)</span></div>
        <div className="card stat"><Bookmark aria-hidden="true" /><strong>{s.bookmarks.length}</strong><span>bookmarks</span></div>
      </section>

      <div className="dash-grid">
        <section className="card">
          <h2 className="h3">Continue learning</h2>
          {lastViewed ? <p>Last opened: <LessonLink lessonKey={lastViewed.lessonKey} /> <span className="muted small">({fmtDate(lastViewed.createdAt)})</span></p> : <p className="muted">You have not opened a lesson yet.</p>}
          {next && <p>Next suggested lesson: <LessonLink lessonKey={next.key} /></p>}
        </section>

        <section className="card">
          <h2 className="h3">Bookmarks</h2>
          {s.bookmarks.length ? (
            <ul className="link-list">{s.bookmarks.map((k) => <li key={k}><LessonLink lessonKey={k} /></li>)}</ul>
          ) : <p className="muted">No bookmarks yet. Use the Bookmark button on any lesson.</p>}
        </section>

        <section className="card span-2">
          <h2 className="h3">Progress by topic</h2>
          <ul className="topic-progress">
            {s.topics.map(({ topic, available, completed }) => (
              <li key={topic.id}>
                <Link to={`/dsa/${topic.id}`}>{topic.title}</Link>
                <div className="progress" aria-label={`${completed} of ${available} available lessons completed`}>
                  <div className="progress-bar" style={{ width: `${(completed / available) * 100}%` }} />
                </div>
                <span className="small muted">{completed}/{available}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2 className="h3">Practice results</h2>
          {Object.keys(s.byLesson).length ? (
            <table className="simple-table">
              <thead><tr><th scope="col">Lesson</th><th scope="col">Correct</th></tr></thead>
              <tbody>
                {Object.entries(s.byLesson).map(([k, v]) => (
                  <tr key={k}><td><LessonLink lessonKey={k} /></td><td>{v.correct}/{v.total}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <p className="muted">No practice answers yet.</p>}
        </section>

        <section className="card">
          <h2 className="h3">Recent activity</h2>
          {progress.activity.length ? (
            <ul className="activity">
              {progress.activity.slice(0, 12).map((a, i) => (
                <li key={`${a.createdAt}-${i}`}>
                  <span className="small muted">{fmtDate(a.createdAt)}</span>{' '}
                  {a.event === 'completed' ? 'Completed' : 'Opened'} <LessonLink lessonKey={a.lessonKey} />
                </li>
              ))}
            </ul>
          ) : <p className="muted">Nothing yet — <Link to="/dsa">open a lesson</Link>.</p>}
        </section>
      </div>
    </div>
  );
}
