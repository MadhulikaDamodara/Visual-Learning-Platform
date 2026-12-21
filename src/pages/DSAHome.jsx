import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { CURRICULUM, LEVELS, LEVEL_ORDER, catalogStats, lessonStatus } from '../data/catalog';
import { useProgress } from '../context/ProgressContext';

const STATUS_FILTERS = [
  { id: 'all', label: 'All lessons' },
  { id: 'available', label: 'Available now' },
  { id: 'interactive', label: 'Interactive only' },
];

export default function DSAHome() {
  const [level, setLevel] = useState('all');
  const [statusFilter, setStatusFilter] = useState('available');
  const [query, setQuery] = useState('');
  const { countCompleted } = useProgress();
  const stats = catalogStats();
  const q = query.trim().toLowerCase();

  const subMatches = (t, s) => {
    const st = lessonStatus(t.id, s.id);
    if (statusFilter === 'available' && st === 'planned') return false;
    if (statusFilter === 'interactive' && st !== 'interactive') return false;
    return !q || s.title.toLowerCase().includes(q) || t.title.toLowerCase().includes(q);
  };

  const topics = CURRICULUM
    .filter((t) => level === 'all' || t.level === level)
    .map((t) => ({ topic: t, subs: t.subtopics.filter((s) => subMatches(t, s)) }))
    .filter((x) => x.subs.length > 0);

  return (
    <div className="container page">
      <header className="page-head">
        <h1>Data Structures &amp; Algorithms</h1>
        <p className="lead">
          {stats.interactive} interactive lessons and {stats.reading} reading lessons are available today.
          The other {stats.planned} lessons in the {stats.topics}-topic roadmap are planned.
        </p>
      </header>

      <div className="filters">
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <span className="visually-hidden">Search lessons</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search lessons, e.g. quick sort, BFS" />
          {query && <button type="button" className="icon-btn" onClick={() => setQuery('')} aria-label="Clear search"><X size={16} /></button>}
        </label>
        <div className="chip-group" role="group" aria-label="Filter by level">
          <button type="button" className={`chip-btn${level === 'all' ? ' is-active' : ''}`} aria-pressed={level === 'all'} onClick={() => setLevel('all')}>All levels</button>
          {LEVEL_ORDER.map((l) => (
            <button key={l} type="button" className={`chip-btn${level === l ? ' is-active' : ''}`} aria-pressed={level === l} onClick={() => setLevel(l)}>{LEVELS[l].label}</button>
          ))}
        </div>
        <div className="chip-group" role="group" aria-label="Filter by availability">
          {STATUS_FILTERS.map((f) => (
            <button key={f.id} type="button" className={`chip-btn${statusFilter === f.id ? ' is-active' : ''}`} aria-pressed={statusFilter === f.id} onClick={() => setStatusFilter(f.id)}>{f.label}</button>
          ))}
        </div>
      </div>

      {topics.length === 0 ? (
        <div className="empty-state">
          <p>No lessons match {query ? <>“{query}”</> : 'these filters'}.</p>
          <button type="button" className="btn btn-ghost" onClick={() => { setQuery(''); setLevel('all'); setStatusFilter('all'); }}>Clear filters</button>
        </div>
      ) : (
        <div className="topic-grid">
          {topics.map(({ topic, subs }) => {
            const done = countCompleted(topic.id, topic.subtopics);
            const counts = { interactive: 0, reading: 0, planned: 0 };
            for (const s of topic.subtopics) counts[lessonStatus(topic.id, s.id)]++;
            const pct = Math.round((done / topic.subtopics.length) * 100);
            return (
              <article key={topic.id} className="card topic-card" style={{ '--topic': topic.color }}>
                <div className="row-between">
                  <h2 className="h3"><Link to={`/dsa/${topic.id}`}>{topic.title}</Link></h2>
                  <span className="badge" style={{ color: LEVELS[topic.level].color, background: LEVELS[topic.level].light }}>{LEVELS[topic.level].label}</span>
                </div>
                <p className="muted small">{topic.description}</p>
                <p className="small">
                  {counts.interactive > 0 && <span className="badge status-interactive">{counts.interactive} interactive</span>}{' '}
                  {counts.reading > 0 && <span className="badge status-reading">{counts.reading} reading</span>}{' '}
                  {counts.planned > 0 && <span className="badge status-planned">{counts.planned} planned</span>}
                </p>
                <ul className="topic-subs">
                  {subs.map((s) => {
                    const st = lessonStatus(topic.id, s.id);
                    return (
                      <li key={s.id}>
                        <Link to={`/dsa/${topic.id}/${s.id}`} className={`status-${st}`}>
                          <span className={`status-dot status-${st}`} aria-hidden="true" />{s.title}
                          <span className="visually-hidden"> ({st})</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <div className="progress" aria-label={`${done} of ${topic.subtopics.length} lessons completed`}>
                  <div className="progress-bar" style={{ width: `${pct}%` }} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
