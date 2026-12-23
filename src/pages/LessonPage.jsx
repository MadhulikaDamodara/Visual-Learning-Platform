import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Award, BookOpen, Bookmark, BookmarkCheck, CheckCircle2, Circle, CodeXml, Dumbbell, ListTree, PlayCircle,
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
  LEVELS, availableLessons, coveredBy, describeLesson, getTopic, hasContent, lessonStatus, STATUS_LABELS,
} from '../data/catalog';
import { dependentsOf, prerequisitesOf } from '../lessons/prerequisites';
import LEGACY_CONTENT from '../data/legacyContent';
import { getLesson, lessonKey } from '../lessons';
import { useProgress } from '../context/ProgressContext';
import NotFound from './NotFound';
import { EXERCISE_COUNTS } from '../data/lessonKeys';
import { parseCodeSet } from '../engine/codeMarkers';

// Loaded only when a student opens "Try it" or a lesson with a coding exercise (Phase 6).
const CodeWorkbench = lazy(() => import('../execution/CodeWorkbench'));
const LessonExercises = lazy(() => import('../exercises/LessonExercises'));

const TABS = [
  { id: 'learn', label: 'Learn', icon: BookOpen },
  { id: 'visualize', label: 'Visualize', icon: PlayCircle },
  { id: 'try', label: 'Try it', icon: CodeXml },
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
        {status === 'covered' && <CoveredLesson subtopic={subtopic} lessonKeyValue={key} />}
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
    if (hasContent(status)) recordVisit(lessonKeyValue);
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
            {hasContent(status) && <MasteryBadge lessonKeyValue={lessonKeyValue} />}
          </div>
          <h1>{subtopic.title}</h1>
        </div>
        <div className="lesson-actions">
          <button type="button" className="btn btn-ghost btn-sm contents-btn" onClick={onOpenContents} aria-haspopup="dialog" aria-controls="curriculum-drawer">
            <ListTree size={16} aria-hidden="true" /> Contents
          </button>
          {hasContent(status) && (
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
      {lesson.topicId === 'sorting' && (
        <p className="small"><Link to={`/compare?a=${lesson.subtopicId}&b=${lesson.subtopicId === 'merge-sort' ? 'quick-sort' : 'merge-sort'}`}>Compare {lesson.title} with another sort on the same input →</Link></p>
      )}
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
            {id === 'practice' && <span className="tab-count">{questionCount + (EXERCISE_COUNTS[lessonKeyValue] ?? 0)}</span>}
          </button>
        ))}
      </div>
      <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="tab-panel">
        {tab === 'learn' && <LearnTab lesson={lesson} onGo={setTab} questionCount={questionCount} lessonKeyValue={lessonKeyValue} />}
        {tab === 'visualize' && <Visualizer lesson={lesson} />}
        {tab === 'try' && <TryItTab lesson={lesson} lessonKeyValue={lessonKeyValue} />}
        {tab === 'practice' && (
          <>
            <Practice lessonKey={lessonKeyValue} build={lesson.practice} />
            {EXERCISE_COUNTS[lessonKeyValue] > 0 && (
              <Suspense fallback={<p className="muted">Loading the coding exercise…</p>}>
                <LessonExercises lessonKey={lessonKeyValue} />
              </Suspense>
            )}
          </>
        )}
      </section>
    </>
  );
}

/** Mastery (ED-04) is shown separately from "opened" and "completed". */
function MasteryBadge({ lessonKeyValue }) {
  const { masteryOf } = useProgress();
  const m = masteryOf(lessonKeyValue);
  if (!m.total) return null;
  const tip = `Mastered when at least ${m.needed} of the ${m.total} practice questions were answered correctly the last time you answered them.`;
  return m.mastered
    ? <span className="badge mastery is-mastered" title={tip}><Award size={13} aria-hidden="true" /> Mastered</span>
    : <span className="badge mastery" title={tip}>Mastery {m.correct}/{m.total}<span className="visually-hidden"> questions answered correctly ({m.needed} needed)</span></span>;
}

/** "Before this lesson" / "Builds towards" links (ED-07). */
function LessonLinks({ lessonKeyValue }) {
  const before = prerequisitesOf(lessonKeyValue).map(describeLesson).filter(Boolean);
  const after = dependentsOf(lessonKeyValue).map(describeLesson).filter(Boolean);
  if (!before.length && !after.length) return null;
  const chips = (items) => <ul className="pill-list">{items.map((l) => <li key={l.key}><Link to={l.path}>{l.topic.title} › {l.subtopic.title}</Link>{l.status === 'reading' && <span className="small muted"> (reading)</span>}</li>)}</ul>;
  return (
    <nav className="lesson-links" aria-label="Related lessons">
      {before.length > 0 && <div><h3 className="h4">Before this lesson</h3>{chips(before)}</div>}
      {after.length > 0 && <div><h3 className="h4">Builds towards</h3>{chips(after)}</div>}
    </nav>
  );
}

/**
 * Worked example (ED-07): four snapshots of the lesson's own visualization on its
 * default input, so the example can never disagree with the algorithm.
 */
/**
 * Shows a visualization snapshot scaled down to fit its card, so nothing is cut off
 * (the snapshot is a static picture: it cannot be scrolled or clicked).
 */
function FitSnapshot({ children }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const fit = () => {
      if (!outer.current || !inner.current) return;
      const w = inner.current.scrollWidth;
      const h = inner.current.scrollHeight;
      const s = Math.min(1, w ? outer.current.clientWidth / w : 1, h ? MAX_SNAPSHOT_HEIGHT / h : 1);
      setScale(Number.isFinite(s) && s > 0 ? s : 1);
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(fit);
    ro.observe(outer.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="worked-view" ref={outer} aria-hidden="true">
      <div className="worked-inner" ref={inner} style={scale < 1 ? { zoom: scale } : undefined}>{children}</div>
    </div>
  );
}
const MAX_SNAPSHOT_HEIGHT = 340;

export function WorkedExample({ lesson }) {
  const steps = useMemo(() => lesson.visual.trace(lesson.visual.defaults), [lesson]);
  const n = steps.length;
  const picks = [...new Set([1, Math.round(n / 3), Math.round((2 * n) / 3), n - 1].map((i) => Math.min(Math.max(i, 0), n - 1)))];
  const View = lesson.visual.View;
  const describe = lesson.visual.fields.map((f) => `${f.label}: ${f.format(lesson.visual.defaults[f.name])}`).join(' · ');
  return (
    <div className="worked-example">
      <h3 className="h4">Worked example</h3>
      <p className="small muted">{describe}</p>
      <ol className="worked-steps">
        {picks.map((i) => (
          <li key={i} className="worked-step">
            <div className="small muted">Step {i + 1} of {n}</div>
            <FitSnapshot><View state={steps[i].state} step={steps[i]} /></FitSnapshot>
            <p className="small">{steps[i].message}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function LearnTab({ lesson, onGo, questionCount, lessonKeyValue }) {
  const c = lesson.content;
  return (
    <div className="learn">
      <LessonLinks lessonKeyValue={lessonKeyValue} />
      <LearnSection n={1} title="Introduction and definition"><Markdown text={c.introduction} /></LearnSection>
      <LearnSection n={2} title="Why it matters and where it is used">
        <Markdown text={c.motivation} />
        <ul className="pill-list">{c.realWorld.map((r) => <li key={r}>{r}</li>)}</ul>
      </LearnSection>
      <LearnSection n={3} title="Key concepts"><ul className="check-list">{c.concepts.map((k) => <li key={k}>{k}</li>)}</ul></LearnSection>
      <LearnSection n={4} title="How it works, step by step">
        <ol className="steps-list">{c.howItWorks.map((s) => <li key={s}>{s}</li>)}</ol>
        <WorkedExample lesson={lesson} />
      </LearnSection>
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

// ── Try it: run and change the lesson's own code (Phase 6) ──────────────────
const RUNNABLE = ['python', 'cpp', 'java'];

function TryItTab({ lesson, lessonKeyValue }) {
  const starters = useMemo(() => {
    const parsed = parseCodeSet(lesson.code ?? {});
    return Object.fromEntries(RUNNABLE.filter((l) => parsed[l]).map((l) => [l, `${parsed[l].text}\n`]));
  }, [lesson]);
  const languages = Object.keys(starters);
  if (!languages.length) return <p className="muted">This lesson has no runnable code yet.</p>;
  return (
    <div className="try-it">
      <p>
        This is the same {lesson.title} code you step through in the visualizer. <strong>Run it, then change it</strong> — use a different
        input list, print the array after every pass, or break it on purpose and see what happens. Your changes are kept in this
        browser; <em>Reset code</em> brings the original back.
      </p>
      <Suspense fallback={<p className="muted">Loading the code editor…</p>}>
        <CodeWorkbench languages={languages} starters={starters} stdin="" draftScope={`lesson/${lessonKeyValue}`} heading={`${lesson.title}: try it`} />
      </Suspense>
    </div>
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
function CoveredLesson({ subtopic, lessonKeyValue }) {
  const target = describeLesson(coveredBy(lessonKeyValue));
  return (
    <div className="learn">
      <div className="notice" role="note">
        <BookOpen size={18} aria-hidden="true" />
        <span><strong>Covered in another lesson.</strong> {subtopic.title} is taught step by step in <Link to={target.path}>{target.topic.title} › {target.subtopic.title}</Link>, with its own visualization, code and practice.</span>
      </div>
      <p><Link className="btn btn-primary" to={target.path}>Open {target.subtopic.title}</Link></p>
    </div>
  );
}

function PlannedLesson({ topic, lessonKeyValue }) {
  const Sandbox = SANDBOXES[lessonKeyValue];
  const available = topic.subtopics.filter((s) => hasContent(lessonStatus(topic.id, s.id)));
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
