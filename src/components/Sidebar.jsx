import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronDown, ChevronRight, X } from 'lucide-react';
import { CURRICULUM, LEVELS, LEVEL_ORDER, lessonStatus, STATUS_LABELS } from '../data/catalog';
import { useProgress } from '../context/ProgressContext';

/**
 * Curriculum navigation. Desktop: sticky column. Mobile: off-canvas drawer
 * controlled by `open` / `onClose`.
 */
export default function Sidebar({ topicId, subtopicId, open, onClose }) {
  const { isCompleted, countCompleted } = useProgress();
  const [expanded, setExpanded] = useState(() => ({ [topicId]: true }));
  const [prevTopic, setPrevTopic] = useState(topicId);
  // Opening a lesson expands its topic; topics opened earlier stay open (render-time adjustment, no effect).
  if (topicId !== prevTopic) {
    setPrevTopic(topicId);
    setExpanded((e) => ({ ...e, [topicId]: true }));
  }
  const [hidePlanned, setHidePlanned] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      {open && <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />}
      <aside className={`sidebar${open ? ' is-open' : ''}`} aria-label="DSA curriculum">
        <div className="sidebar-head">
          <div>
            <div className="eyebrow">DSA curriculum</div>
            <label className="small muted check-inline">
              <input type="checkbox" checked={hidePlanned} onChange={(e) => setHidePlanned(e.target.checked)} /> Hide planned lessons
            </label>
          </div>
          <button type="button" className="icon-btn sidebar-close" onClick={onClose} aria-label="Close curriculum"><X size={18} /></button>
        </div>
        {LEVEL_ORDER.map((level) => (
          <div key={level} className="sidebar-level">
            <div className="sidebar-level-title" style={{ color: LEVELS[level].color }}>{LEVELS[level].label}</div>
            {CURRICULUM.filter((t) => t.level === level).map((topic) => {
              const subs = topic.subtopics.filter((s) => !hidePlanned || lessonStatus(topic.id, s.id) !== 'planned');
              if (!subs.length) return null;
              const isOpen = Boolean(expanded[topic.id]);
              const done = countCompleted(topic.id, topic.subtopics);
              return (
                <div key={topic.id} className="sidebar-topic">
                  <button
                    type="button"
                    className={`sidebar-topic-btn${topic.id === topicId ? ' is-current' : ''}`}
                    aria-expanded={isOpen}
                    onClick={() => setExpanded((e) => ({ ...e, [topic.id]: !isOpen }))}
                  >
                    {isOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                    <span className="grow">{topic.title}</span>
                    <span className="small muted" aria-label={`${done} of ${topic.subtopics.length} completed`}>{done}/{topic.subtopics.length}</span>
                  </button>
                  {isOpen && (
                    <ul className="sidebar-subs">
                      {subs.map((s) => {
                        const status = lessonStatus(topic.id, s.id);
                        const key = `${topic.id}/${s.id}`;
                        const current = topic.id === topicId && s.id === subtopicId;
                        return (
                          <li key={s.id}>
                            <Link
                              to={`/dsa/${topic.id}/${s.id}`}
                              className={`sidebar-sub status-${status}${current ? ' is-current' : ''}`}
                              aria-current={current ? 'page' : undefined}
                              onClick={onClose}
                            >
                              <span className={`status-dot status-${status}`} title={STATUS_LABELS[status]} aria-hidden="true" />
                              <span className="grow">{s.title}</span>
                              <span className="visually-hidden">({STATUS_LABELS[status]})</span>
                              {isCompleted(key) && <CheckCircle2 size={14} className="done-icon" aria-label="completed" />}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </aside>
    </>
  );
}
