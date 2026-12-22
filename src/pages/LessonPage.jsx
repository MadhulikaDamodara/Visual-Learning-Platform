import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, ArrowRight, BookOpen, Bookmark, BookmarkCheck, CheckCircle2, Circle, Dumbbell, ListTree, PlayCircle,
} from 'lucide-react';
import Sidebar from '../components/Sidebar';
import { LessonSaveIndicator } from '../components/SaveStatus';
import Markdown from '../components/Markdown';
import ComplexityTable from '../components/ComplexityTable';
import Visualizer from '../engine/Visualizer';
import CodePanel from '../engine/CodePanel';
import Practice from '../practice/Practice';
import { SANDBOXES } from '../components/sandboxes/Sandboxes';
import {
  LEVELS, availableLessons, getTopic, lessonStatus, STATUS_LABELS,
} from '../data/catalog';
import LEGACY_CONTENT from '../data/legacyContent';
import { getLesson, lessonKey } from '../lessons';
import { useProgress } from '../context/ProgressContext';
import NotFound from './NotFound';

const TABS = [
  { id: 'learn', label: 'Learn', icon: BookOpen },
  { id: 'visualize', label: 'Visualize', icon: PlayCircle },
  { id: 'practice', label: 'Practice', icon: Dumbbell },
];

export default function LessonPage() {
  const { topicId, subtopicId } = useParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const topic = getTopic(topicId);
  const subtopic = topic?.subtopics.find((s) => s.id === subtopicId);

  useEffect(() => { window.scrollTo(0, 0); }, [topicId, subtopicId]);

  if (!topic || !subtopic) return <NotFound message="That lesson does not exist." />;

  const key = lessonKey(topicId, subtopicId);
  const status = lessonStatus(topicId, subtopicId);

  return (
    <div className="lesson-layout">
      <Sidebar topicId={topicId} subtopicId={subtopicId} open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <div className="lesson-main">
        <LessonHeader topic={topic} subtopic={subtopic} status={status} lessonKeyValue={key} onOpenContents={() => setDrawerOpen(true)} />
        {status === 'interactive' && <InteractiveLesson key={key} lesson={getLesson(topicId, subtopicId)} lessonKeyValue={key} />}
        {status === 'reading' && <ReadingLesson key={key} content={LEGACY_CONTENT[key]} lessonKeyValue={key} />}
        {status === 'planned' && <PlannedLesson key={key} topic={topic} lessonKeyValue={key} />}
        <PrevNext lessonKeyValue={key} />
      </div>
    </div>
  );
}

function LessonHeader({ topic, subtopic, status, lessonKeyValue, onOpenContents }) {
  const { isCompleted, isBookmarked, setStatus, toggleBookmark, recordVisit } = useProgress();
  const level = LEVELS[topic.level];
  const done = isCompleted(lessonKeyValue);
  const marked = isBookmarked(lessonKeyValue);

  useEffect(() => {
    if (status !== 'planned') recordVisit(lessonKeyValue);
  }, [lessonKeyValue, status, recordVisit]);

  return (
    <header className="lesson-header">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/dsa">DSA</Link><span aria-hidden="true">›</span>
        <Link to={`/dsa/${topic.id}`}>{topic.title}</Link><span aria-hidden="true">›</span>
        <span aria-current="page">{subtopic.title}</span>
      </nav>
      <div className="lesson-title-row">
        <div>
          <div className="row-gap small">
            <span className="badge" style={{ color: level.color, background: level.light }}>{level.label}</span>
            <span className={`badge status-${status}`}>{STATUS_LABELS[status]}</span>
          </div>
          <h1>{subtopic.title}</h1>
        </div>
        <div className="lesson-actions">
          <button type="button" className="btn btn-ghost btn-sm contents-btn" onClick={onOpenContents} aria-haspopup="dialog" aria-controls="curriculum-drawer">
            <ListTree size={16} aria-hidden="true" /> Contents
          </button>
          {status !== 'planned' && (
            <>
              <button type="button" className={`btn btn-sm ${marked ? 'btn-soft' : 'btn-ghost'}`} aria-pressed={marked} onClick={() => toggleBookmark(lessonKeyValue)}>
                {marked ? <BookmarkCheck size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />} {marked ? 'Bookmarked' : 'Bookmark'}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${done ? 'btn-success' : 'btn-ghost'}`}
                aria-pressed={done}
                onClick={() => setStatus(lessonKeyValue, done ? 'in_progress' : 'completed')}
              >
                {done ? <CheckCircle2 size={16} aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />} {done ? 'Completed' : 'Mark complete'}
              </button>
              <LessonSaveIndicator lessonKey={lessonKeyValue} />
            </>
          )}
        </div>
      </div>
    </header>
  );
}

// ── Interactive lesson (Stage 1) ─────────────────────────────────────────────
function InteractiveLesson({ lesson, lessonKeyValue }) {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'learn';
  // Only the count is needed here; Practice builds a fresh randomised session itself (ED-01).
  const questionCount = useMemo(() => lesson.practice().length, [lesson]);
  const setTab = (id) => setParams(id === 'learn' ? {} : { tab: id }, { replace: true });

  return (
    <>
      <p className="lesson-summary">{lesson.summary}</p>
      <div className="tabs" role="tablist" aria-label="Lesson sections">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            className={`tab${tab === id ? ' is-active' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={16} aria-hidden="true" /> {label}
            {id === 'practice' && <span className="tab-count">{questionCount}</span>}
          </button>
        ))}
      </div>
      <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="tab-panel">
        {tab === 'learn' && <LearnTab lesson={lesson} onGo={setTab} questionCount={questionCount} />}
        {tab === 'visualize' && <Visualizer lesson={lesson} />}
        {tab === 'practice' && <Practice lessonKey={lessonKeyValue} build={lesson.practice} />}
      </section>
    </>
  );
}

function LearnTab({ lesson, onGo, questionCount }) {
  const c = lesson.content;
  return (
    <div className="learn">
      <LearnSection n={1} title="Introduction and definition"><Markdown text={c.introduction} /></LearnSection>
      <LearnSection n={2} title="Why it matters and where it is used">
        <Markdown text={c.motivation} />
        <ul className="pill-list">{c.realWorld.map((r) => <li key={r}>{r}</li>)}</ul>
      </LearnSection>
      <LearnSection n={3} title="Key concepts"><ul className="check-list">{c.concepts.map((k) => <li key={k}>{k}</li>)}</ul></LearnSection>
      <LearnSection n={4} title="How it works, step by step"><ol className="steps-list">{c.howItWorks.map((s) => <li key={s}>{s}</li>)}</ol></LearnSection>
      <LearnSection n={5} title="Interactive visualization">
        <div className="callout">
          <p>Run the real algorithm on your own input and step through every operation — forwards and backwards — with the code line highlighted.</p>
          <button type="button" className="btn btn-primary" onClick={() => onGo('visualize')}><PlayCircle size={16} aria-hidden="true" /> Open the visualizer</button>
        </div>
      </LearnSection>
      <LearnSection n={6} title="Code and pseudocode">
        <CodePanel code={lesson.code} activeLine={null} lineNotes={{}} />
      </LearnSection>
      <LearnSection n={7} title="Time and space complexity">
        <div className="complexity-grid">
          {c.complexity.rows.map((r) => (
            <div key={r.label} className="complexity-card">
              <div className="small muted">{r.label}</div>
              <div className={`big-o ${bigOClass(r.value)}`}>{r.value}</div>
              <p className="small">{r.note}</p>
            </div>
          ))}
        </div>
        {c.complexity.properties?.length > 0 && <ul className="pill-list">{c.complexity.properties.map((p) => <li key={p}>{p}</li>)}</ul>}
      </LearnSection>
      <LearnSection n={8} title="Advantages and limitations">
        <div className="two-col">
          <div><h4>Advantages</h4><ul className="check-list">{c.advantages.map((a) => <li key={a}>{a}</li>)}</ul></div>
          <div><h4>Limitations</h4><ul className="cross-list">{c.limitations.map((a) => <li key={a}>{a}</li>)}</ul></div>
        </div>
      </LearnSection>
      <LearnSection n={9} title="Common mistakes and misconceptions">
        <div className="mistakes">
          {c.mistakes.map((m) => (
            <div key={m.mistake} className="mistake">
              <p><AlertTriangle size={16} aria-hidden="true" /> <strong>Mistake:</strong> {m.mistake}</p>
              <p><CheckCircle2 size={16} aria-hidden="true" /> <strong>Instead:</strong> {m.fix}</p>
            </div>
          ))}
        </div>
      </LearnSection>
      <LearnSection n={10} title="Practice and assessment">
        <div className="callout">
          <p>{questionCount} questions: concept checks, predicting the next step, tracing, predicting output and finding bugs — with hints and explanations.</p>
          <button type="button" className="btn btn-primary" onClick={() => onGo('practice')}><Dumbbell size={16} aria-hidden="true" /> Start practising</button>
        </div>
      </LearnSection>
    </div>
  );
}

export function bigOClass(v = '') {
  if (/O\(1\)/.test(v)) return 'o-good';
  if (/O\(log/.test(v)) return 'o-great';
  if (/O\(n log/.test(v) || /O\(n\)/.test(v) || /O\(n \+/.test(v) || /O\(V \+ E\)/.test(v)) return 'o-ok';
  return 'o-bad';
}

function LearnSection({ n, title, children }) {
  return (
    <section className="learn-section" aria-labelledby={`learn-${n}`}>
      <h2 id={`learn-${n}`}><span className="section-num" aria-hidden="true">{n}</span>{title}</h2>
      {children}
    </section>
  );
}

// ── Reading lesson (legacy content) ─────────────────────────────────────────
function ReadingLesson({ content, lessonKeyValue }) {
  const Sandbox = SANDBOXES[lessonKeyValue];
  const questions = useMemo(() => (content.quiz ?? []).map((q, i) => ({
    id: `${lessonKeyValue}#${i}`, type: 'mcq', prompt: q.q, options: q.opts, answer: q.ans, explanation: q.exp,
  })), [content, lessonKeyValue]);
  return (
    <div className="learn">
      <div className="notice" role="note">
        <BookOpen size={18} aria-hidden="true" />
        <span><strong>Reading lesson.</strong> Explanation, code and a short quiz. A step-by-step visualization for this lesson is planned but not built yet.</span>
      </div>
      <section className="learn-section"><h2>Explanation</h2><Markdown text={content.explanation} /></section>
      {content.keyPoints?.length > 0 && <section className="learn-section"><h2>Key points</h2><ul className="check-list">{content.keyPoints.map((k) => <li key={k}>{k}</li>)}</ul></section>}
      {content.complexity?.length > 0 && <section className="learn-section"><h2>Complexity</h2><ComplexityTable rows={content.complexity} /></section>}
      {content.realWorld?.length > 0 && <section className="learn-section"><h2>Real-world applications</h2><ul className="pill-list">{content.realWorld.map((r) => <li key={r}>{r}</li>)}</ul></section>}
      {Sandbox && (
        <section className="learn-section">
          <h2>Sandbox</h2>
          <p className="muted small">Free-play sandbox: apply one operation at a time. (Not step-recorded.)</p>
          <Sandbox color="#2563eb" light="#eff6ff" />
        </section>
      )}
      {content.codes && <section className="learn-section"><h2>Code</h2><CodePanel code={content.codes} defaultLang="python" /></section>}
      {questions.length > 0 && <section className="learn-section"><h2>Quick quiz</h2><Practice lessonKey={lessonKeyValue} questions={questions} /></section>}
    </div>
  );
}

// ── Planned lesson ──────────────────────────────────────────────────────────
function PlannedLesson({ topic, lessonKeyValue }) {
  const Sandbox = SANDBOXES[lessonKeyValue];
  const available = topic.subtopics.filter((s) => lessonStatus(topic.id, s.id) !== 'planned');
  return (
    <div className="learn">
      <div className="notice notice-planned" role="note">
        <ListTree size={18} aria-hidden="true" />
        <span><strong>Planned lesson.</strong> This lesson is part of the curriculum roadmap but has no content yet.</span>
      </div>
      <p>{topic.description}</p>
      {available.length > 0 ? (
        <>
          <h2 className="h3">Available now in {topic.title}</h2>
          <ul className="link-list">
            {available.map((s) => (
              <li key={s.id}><Link to={`/dsa/${topic.id}/${s.id}`}>{s.title}</Link> <span className={`badge status-${lessonStatus(topic.id, s.id)}`}>{STATUS_LABELS[lessonStatus(topic.id, s.id)]}</span></li>
            ))}
          </ul>
        </>
      ) : <p className="muted">No lessons in this topic are available yet. <Link to="/dsa">Browse available lessons</Link>.</p>}
      {Sandbox && (
        <section className="learn-section">
          <h2>Sandbox</h2>
          <p className="muted small">Free-play sandbox from the original prototype (not step-recorded).</p>
          <Sandbox color="#2563eb" light="#eff6ff" />
        </section>
      )}
    </div>
  );
}

function PrevNext({ lessonKeyValue }) {
  const list = availableLessons();
  const i = list.findIndex((l) => l.key === lessonKeyValue);
  const prev = i > 0 ? list[i - 1] : null;
  const next = i >= 0 ? list[i + 1] : list[0];
  return (
    <nav className="prev-next" aria-label="Lesson navigation">
      {prev ? (
        <Link to={`/dsa/${prev.topic.id}/${prev.subtopic.id}`} className="pn-link">
          <ArrowLeft size={16} aria-hidden="true" /><span><small>Previous</small>{prev.subtopic.title}</span>
        </Link>
      ) : <span />}
      {next && (
        <Link to={`/dsa/${next.topic.id}/${next.subtopic.id}`} className="pn-link pn-next">
          <span><small>Next available lesson</small>{next.subtopic.title}</span><ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}
