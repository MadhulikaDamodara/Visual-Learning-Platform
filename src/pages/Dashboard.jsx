import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Bookmark, CheckCircle2, Clock, RotateCcw, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { CURRICULUM, availableLessons, describeLesson, hasContent, lessonStatus } from '../data/catalog';
import { currentAnswers, masteryTotal } from '../data/lessonKeys';
import { masteryFrom } from '../context/progressModel';
import ProgressBar from '../components/ProgressBar';

/** Pure summary used by the dashboard (unit-tested separately). */
export function summarize({ progress, bookmarks, stats }) {
  const available = availableLessons();
  const availableKeys = new Set(available.map((l) => l.key));
  const completed = Object.entries(progress).filter(([k, v]) => v.status === 'completed' && availableKeys.has(k)).map(([k]) => k);
  const inProgress = Object.entries(progress).filter(([k, v]) => v.status === 'in_progress' && availableKeys.has(k)).map(([k]) => k);
  // Mastery (ED-04) is independent of opening a lesson or marking it complete.
  const mastered = available.filter((l) => masteryFrom(currentAnswers(l.key, stats.latest?.[l.key]), masteryTotal(l.key)).mastered).map((l) => l.key);
  // All-time totals (server-side aggregation for accounts), not the capped list of recent attempts (AU-04).
  const byLesson = stats.byLesson;
  const topics = CURRICULUM.map((t) => {
    const keys = t.subtopics.filter((s) => hasContent(lessonStatus(t.id, s.id))).map((s) => `${t.id}/${s.id}`);
    return { topic: t, available: keys.length, completed: keys.filter((k) => progress[k]?.status === 'completed').length, mastered: keys.filter((k) => mastered.includes(k)).length };
  }).filter((x) => x.available > 0);
  return {
    availableCount: available.length,
    completed,
    inProgress,
    mastered,
    bookmarks: Object.keys(bookmarks),
    attempts: stats.total,
    accuracy: stats.total ? Math.round((stats.correct / stats.total) * 100) : null,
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
      </header>

      <section className="stat-cards" aria-label="Summary">
        <div className="card stat"><CheckCircle2 aria-hidden="true" /><strong>{s.completed.length}<small>/{s.availableCount}</small></strong><span>lessons completed</span></div>
        <div className="card stat"><Award aria-hidden="true" /><strong>{s.mastered.length}</strong><span>lessons mastered (≥ 80% correct)</span></div>
        <div className="card stat"><Clock aria-hidden="true" /><strong>{s.inProgress.length}</strong><span>opened, not completed</span></div>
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
            {s.topics.map(({ topic, available, completed, mastered }) => (
              <li key={topic.id}>
                <Link to={`/dsa/${topic.id}`}>{topic.title}</Link>
                <ProgressBar value={completed} max={available} label={`${topic.title}: ${completed} of ${available} available lessons completed`} />
                <span className="small muted">{completed}/{available}{mastered > 0 && ` · ${mastered} mastered`}</span>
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

        {progress.isGuest && <GuestReset />}
      </div>
    </div>
  );
}

/** Guests can clear the progress stored in this browser (AU-12). Accounts reset from the Profile page. */
function GuestReset() {
  const { resetAll, isEmpty } = useProgress();
  const [message, setMessage] = useState('');
  const reset = async () => {
    if (!window.confirm('Delete all progress, bookmarks and practice history stored in this browser? This cannot be undone.')) return;
    setMessage((await resetAll()) ? 'Progress in this browser was reset.' : 'Could not reset your progress.');
  };
  return (
    <section className="card span-2">
      <h2 className="h3">Start over</h2>
      <p className="small muted">Clears the guest progress, bookmarks and practice history kept in this browser (all its tabs). It does not affect any account.</p>
      <button type="button" className="btn btn-ghost btn-sm" onClick={reset} disabled={isEmpty}>
        <RotateCcw size={14} aria-hidden="true" /> Reset progress in this browser
      </button>
      {message && <p className="small" role="status">{message}</p>}
    </section>
  );
}
