import { Link } from 'react-router-dom';
import { BookOpen, Dumbbell, LineChart, PlayCircle, Code2, Footprints } from 'lucide-react';
import { catalogStats } from '../data/catalog';

const SUBJECTS = [
  { name: 'Data Structures & Algorithms', desc: 'Sorting, searching, arrays, stacks, queues, linked lists, trees, graphs, dynamic programming', status: 'available', path: '/dsa' },
  { name: 'Database Management Systems', desc: 'ER models, SQL, joins, indexing, B+ trees, normalization, transactions', status: 'planned' },
  { name: 'Operating Systems', desc: 'Processes, CPU scheduling, deadlocks, memory management, paging', status: 'planned' },
  { name: 'Computer Networks', desc: 'OSI & TCP/IP, addressing, routing, TCP/UDP, DNS, HTTP', status: 'planned' },
  { name: 'Mathematics', desc: 'Linear algebra, probability, statistics, discrete maths, graph theory', status: 'planned' },
  { name: 'AI & Machine Learning', desc: 'Regression, classification, decision trees, neural networks, clustering', status: 'planned' },
];

const FEATURES = [
  { icon: PlayCircle, title: 'Recorded, steppable execution', desc: 'Every visualization runs the real algorithm and records each step, so you can play, pause and step forwards and backwards.' },
  { icon: Code2, title: 'Code that follows along', desc: 'Pseudocode, Python, C++ and Java with the executing line highlighted and explained at every step.' },
  { icon: Footprints, title: 'Your input, your experiment', desc: 'Type your own data, pick a preset (sorted, reversed, duplicates…) or randomise, and watch how the behaviour changes.' },
  { icon: BookOpen, title: 'Structured lessons', desc: 'Definition, motivation, concepts, step-by-step working, complexity, trade-offs and common mistakes.' },
  { icon: Dumbbell, title: 'Practice with feedback', desc: 'Concept checks, predict-the-next-step, tracing, predict-the-output and find-the-bug questions with hints.' },
  { icon: LineChart, title: 'Progress that follows you', desc: 'Create an account to keep completed lessons, bookmarks and practice history across devices.' },
];

export default function Home() {
  const stats = catalogStats();
  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">Learn → Visualize → Experiment → Practise</p>
        <h1>Understand algorithms by <span className="accent">watching them run</span></h1>
        <p className="lead">
          Interactive Data Structures &amp; Algorithms lessons where every step of the real algorithm is recorded,
          explained and synchronised with the code.
        </p>
        <div className="row-gap center">
          <Link to="/dsa/sorting/bubble-sort" className="btn btn-primary btn-lg">Start with Bubble Sort</Link>
          <Link to="/dsa" className="btn btn-ghost btn-lg">Browse all lessons</Link>
        </div>
      </section>

      <section className="stats" aria-label="What is available today">
        <div><strong>{stats.interactive}</strong><span>interactive lessons</span></div>
        <div><strong>{stats.covered}</strong><span>more subtopics covered inside them</span></div>
        <div><strong>{stats.planned}</strong><span>{stats.planned ? 'more planned' : 'DSA subtopics still planned'}</span></div>
        <div><strong>{stats.topics}</strong><span>DSA topics in the roadmap</span></div>
      </section>

      <section className="container section">
        <h2 className="section-title">What you can do here</h2>
        <div className="feature-grid">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <article key={title} className="card feature">
              <Icon size={24} aria-hidden="true" className="feature-icon" />
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container section">
        <h2 className="section-title">Subjects</h2>
        <p className="center muted">DSA is available now. The other subjects are on the roadmap and are not built yet.</p>
        <div className="subject-grid">
          {SUBJECTS.map((s) => (
            s.status === 'available' ? (
              <Link key={s.name} to={s.path} className="card subject is-available">
                <h3>{s.name}</h3><p>{s.desc}</p><span className="badge status-interactive">Available</span>
              </Link>
            ) : (
              <div key={s.name} className="card subject" aria-disabled="true">
                <h3>{s.name}</h3><p>{s.desc}</p><span className="badge status-planned">Planned</span>
              </div>
            )
          ))}
        </div>
      </section>
    </div>
  );
}
