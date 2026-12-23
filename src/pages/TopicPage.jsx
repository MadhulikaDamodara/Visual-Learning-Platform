import { Link, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { LEVELS, getTopic, lessonStatus, STATUS_LABELS } from '../data/catalog';
import { useProgress } from '../context/ProgressContext';
import NotFound from './NotFound';
import ProgressBar from '../components/ProgressBar';

const STATUS_DESC = {
  interactive: 'Learn · Visualize step by step · Practice',
  reading: 'Explanation · Code · Quiz',
  covered: 'Taught inside another lesson of this topic',
  planned: 'Not available yet',
};

export default function TopicPage() {
  const { topicId } = useParams();
  const topic = getTopic(topicId);
  const { isCompleted, countCompleted } = useProgress();
  if (!topic) return <NotFound message="That topic does not exist." />;
  const level = LEVELS[topic.level];
  const done = countCompleted(topic.id, topic.subtopics);
  const total = topic.subtopics.length;

  return (
    <div className="container page narrow">
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/dsa">DSA</Link><span aria-hidden="true">›</span><span aria-current="page">{topic.title}</span></nav>
      <header className="page-head">
        <span className="badge" style={{ color: level.color, background: level.light }}>{level.label}</span>
        <h1>{topic.title}</h1>
        <p className="lead">{topic.description}</p>
        <ProgressBar value={done} max={total} label={`${done} of ${total} completed`} />
        <p className="small muted">{done} of {total} completed</p>
      </header>
      <ol className="lesson-list">
        {topic.subtopics.map((s, i) => {
          const st = lessonStatus(topic.id, s.id);
          const key = `${topic.id}/${s.id}`;
          return (
            <li key={s.id}>
              <Link to={`/dsa/${topic.id}/${s.id}`} className={`lesson-row status-${st}`}>
                <span className="lesson-num" aria-hidden="true">{isCompleted(key) ? <CheckCircle2 size={18} /> : i + 1}</span>
                <span className="grow">
                  <span className="lesson-row-title">{s.title}</span>
                  <span className="small muted">{STATUS_DESC[st]}</span>
                </span>
                <span className={`badge status-${st}`}>{STATUS_LABELS[st]}</span>
                {isCompleted(key) && <span className="visually-hidden">completed</span>}
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
