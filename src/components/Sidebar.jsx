import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronDown, ChevronRight, X } from 'lucide-react';
import { CURRICULUM, LEVELS, LEVEL_ORDER, lessonStatus, STATUS_LABELS } from '../data/catalog';
import { useProgress } from '../context/ProgressContext';

/**
 * Curriculum navigation. Desktop: sticky column. Mobile (≤ 960 px): off-canvas drawer
 * controlled by `open` / `onClose`.
 *
 * While the drawer is open it behaves as a modal dialog (AU-05): focus moves into it,
 * Tab / Shift+Tab stay inside it, everything else on the page is `inert`, Escape or the
 * backdrop closes it, and focus returns to the control that opened it.
 */
export const DRAWER_QUERY = '(max-width: 960px)';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Marks every element outside `el` (siblings of it and of each ancestor) inert; returns an undo function. */
export function makeOutsideInert(el) {
  const changed = [];
  for (let node = el; node && node.parentElement && node !== document.body; node = node.parentElement) {
    for (const sibling of node.parentElement.children) {
      if (sibling === node || sibling.hasAttribute('inert') || sibling.tagName === 'SCRIPT') continue;
      sibling.setAttribute('inert', '');
      changed.push(sibling);
    }
  }
  return () => changed.forEach((n) => n.removeAttribute('inert'));
}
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

  const asideRef = useRef(null);
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    if (!open) return undefined;
    const aside = asideRef.current;
    const opener = document.activeElement;
    const restoreInert = makeOutsideInert(aside);
    closeRef.current?.focus();

    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onCloseRef.current(); return; }
      if (e.key !== 'Tab') return;
      const items = [...aside.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!aside.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);

    // Widening the window turns the drawer back into a normal column: close it so nothing stays inert.
    const mq = window.matchMedia?.(DRAWER_QUERY);
    const onMedia = () => { if (mq && !mq.matches) onCloseRef.current(); };
    mq?.addEventListener?.('change', onMedia);

    return () => {
      document.removeEventListener('keydown', onKey);
      mq?.removeEventListener?.('change', onMedia);
      restoreInert();
      if (opener && opener !== document.body && document.contains(opener)) opener.focus();
    };
  }, [open]);

  return (
    <>
      {open && <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />}
      <aside
        ref={asideRef}
        id="curriculum-drawer"
        className={`sidebar${open ? ' is-open' : ''}`}
        aria-label="DSA curriculum"
        role={open ? 'dialog' : undefined}
        aria-modal={open ? 'true' : undefined}
      >
        <div className="sidebar-head">
          <div>
            <div className="eyebrow">DSA curriculum</div>
            <label className="small muted check-inline">
              <input type="checkbox" checked={hidePlanned} onChange={(e) => setHidePlanned(e.target.checked)} /> Hide planned lessons
            </label>
          </div>
          <button ref={closeRef} type="button" className="icon-btn sidebar-close" onClick={onClose} aria-label="Close curriculum"><X size={18} /></button>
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
