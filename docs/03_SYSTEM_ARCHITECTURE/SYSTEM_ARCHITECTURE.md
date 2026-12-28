# System Architecture

**Purpose:** explain how the Visual Learning Platform is built, using the real module names, endpoints and data structures.
**Scope:** the Stage 1 implementation on branch `feature/stage1-mvp`.
**Verification status:** every flow described here is exercised by an automated test (referenced inline).

---

## 1. High-level architecture

A **React single-page application** (SPA) talks to a **Flask JSON API** backed by **SQLite**. In development, Vite serves the SPA and proxies `/api/*` to Flask. In production, Flask (behind gunicorn) can serve both the built SPA and the API from one origin.

```mermaid
flowchart LR
  subgraph Browser
    SPA[React 18 SPA<br/>Vite build]
    LS[(localStorage<br/>guest progress)]
    SPA <--> LS
  end
  subgraph Server
    Flask[Flask 3 app<br/>app/__init__.py create_app]
    DB[(SQLite<br/>vlp.sqlite3)]
    Flask <--> DB
  end
  SPA -- "fetch /api/* (JSON, cookie, X-Requested-With: VLP)" --> Flask
  Flask -- "index.html + assets (optional, VLP_FRONTEND_DIST)" --> SPA
  Flask -. "C++/Java (optional, Phase 3–4): /api/execution → engine adapter" .-> Engine[(Execution engine<br/>separate host: Judge0 / Piston)]
  SPA -- "Phase 2: sandboxed iframe (origin null) + Worker" --> Runner[Python runner<br/>Pyodide 314.0.8, no network]
  Flask -- "/runner/* (sandbox CSP), /pyodide/314.0.8/* (pre-compressed)" --> Runner
```

Students' Python runs in the browser in a sandbox that cannot use their session; see [CODE_EXECUTION.md](CODE_EXECUTION.md).

**Key design decision:** the *learning engine runs entirely in the browser*. Algorithms, traces, visualizations and practice grading need no server. The server only stores user data. So:
- lessons work offline / without an account (guest mode);
- the API stays small (17 endpoints) and easy to secure;
- there is no server cost per visualization step.

## 2. Frontend architecture

```mermaid
flowchart TB
  main[main.jsx] --> App[App.jsx<br/>BrowserRouter + providers]
  App --> AuthP[AuthProvider<br/>context/AuthContext.jsx]
  AuthP --> ProgP[ProgressProvider<br/>context/ProgressContext.jsx]
  ProgP --> Routes
  Routes --> Home & DSAHome & TopicPage & Dashboard & Profile & Auth[Login/Register] & NotFound
  Routes -->|lazy import| LessonPage
  LessonPage --> Sidebar
  LessonPage --> Interactive[InteractiveLesson<br/>Learn / Visualize / Practice tabs]
  LessonPage --> Reading[ReadingLesson<br/>legacy content]
  LessonPage --> Planned[PlannedLesson]
  Interactive --> Visualizer[engine/Visualizer.jsx]
  Interactive --> Practice[practice/Practice.jsx]
  Visualizer --> usePlayer[engine/usePlayer.js]
  Visualizer --> CodePanel[engine/CodePanel.jsx]
  Visualizer --> View[lesson.visual.View<br/>ArrayView, HeapView, StackView, QueueView,<br/>CircularQueueView, LinkedListView, BstView,<br/>GraphView, DPView, BracketView]
  Visualizer -->|lesson.visual.trace input| Tracers[algorithms/*.js]
  Tracers --> Trace[engine/trace.js createTrace]
  Practice --> Gen[practice/generators.js grade]
  ProgP --> Client[api/client.js]
  AuthP --> Client
```

### Layers

| Layer | Folder | Responsibility | Depends on |
|---|---|---|---|
| Algorithms | `src/algorithms` | Pure functions: run the real algorithm, return `Step[]` | `engine/trace.js` only |
| Engine | `src/engine` | Playback, code sync, inputs, views | React |
| Lessons | `src/lessons` | Data: content + visual config + code + practice per lesson | algorithms, views, fields, generators |
| Practice | `src/practice` | Question UI, grading, trace-based generators | ProgressContext |
| State | `src/context` | Auth and progress stores shared by all pages | api client |
| Pages / components | `src/pages`, `src/components` | Screens and navigation | everything above |
| Catalogue | `src/data` | Curriculum outline and honest status per subtopic | `lessonKeys.js` |

Dependencies point **downwards only**: algorithms know nothing about React, and lessons know nothing about pages. That is why tracers are unit-testable without a browser.

### Code splitting
`LessonPage` (lesson content, engine, views and legacy content) is loaded with `React.lazy`. The catalogue uses the tiny `data/lessonKeys.js` instead of importing lesson modules. Measured result: the initial JavaScript fell from 179.8 kB to 76.7 kB gzipped (see the [performance report](../11_TESTING_AND_QUALITY/PERFORMANCE_REPORT.md)).

## 3. The visualization engine (core concept)

```mermaid
sequenceDiagram
  participant U as Student
  participant V as Visualizer
  participant L as lesson.visual
  participant T as Tracer (algorithms/*)
  participant P as usePlayer
  participant C as CodePanel
  U->>V: types input / picks preset / Random
  V->>L: field.parse(text) → value or error
  V->>L: validate(input) (e.g. "array must be sorted")
  V->>T: trace(input)
  T-->>V: Step[] (recorded once)
  V->>P: usePlayer(steps)
  U->>P: play / pause / step ± / scrub / keys
  P-->>V: index → step
  V->>V: render <View state=step.state>
  V->>C: activeLine = step.line
  C-->>U: highlights line(s) with marker "step.line" in every language
```

**Step contract** (`src/engine/trace.js`):

```js
{
  line:     'compare',                         // marker key → highlighted code line(s)
  message:  'Compare a[2]=5 and a[3]=2: 5 > 2, so they are out of order.',
  vars:     { n: 5, i: 0, j: 2, swapped: true },
  state:    { array: [1,4,5,2,8], marks: { 2: 'compare', 3: 'compare' }, pointers: { j: 2, 'j+1': 3 } },
  counters: { comparisons: 3, swaps: 2 }
}
```

**Code markers** (`src/engine/codeMarkers.js`): code listings end lines with `//@key` or `#@key`. The parser strips the markers and builds `lineMap = { key: [lineNumbers] }`, so one `step.line` highlights the matching line in pseudocode, Python, C++ and Java. A test checks every step's `line` exists in all four listings.

Why record instead of animate? The original prototype animated with `setTimeout` inside the algorithm loop, which made step-backward impossible and let the visualization drift from the code. Recording makes every control an index change, and guarantees that what you see **is** what the algorithm did.

## 4. Backend architecture

```mermaid
flowchart TB
  Req[HTTP request] --> CSRF[security.csrf_guard<br/>before_request]
  CSRF --> Load[auth.load_current_user<br/>before_request → g.user]
  Load --> BP{Blueprint}
  BP --> AuthBP[auth.bp /api/auth/*]
  BP --> ProgBP[progress.bp /api/me/*]
  BP --> Health["/api/health"]
  BP --> SPA[spa route<br/>only if VLP_FRONTEND_DIST]
  AuthBP & ProgBP --> Val[validation.py]
  AuthBP & ProgBP --> DBM[db.get_db<br/>one sqlite3 connection per request]
  AuthBP --> Lim[security.limiter<br/>sliding-window rate limits]
  AuthBP & ProgBP --> Err[errors.ApiError → JSON]
  BP --> Hdr[security.add_security_headers<br/>after_request]
```

| File | Responsibility |
|---|---|
| `app/__init__.py` | App factory, config from env, cookie settings, run migrations, register hooks and blueprints, optional SPA serving |
| `app/db.py` | Connection per request (`g.db`), `PRAGMA foreign_keys=ON`, WAL, versioned migrations using `PRAGMA user_version` |
| `app/auth.py` | Register, login, logout, me, profile, password change, account deletion; `login_required`; session versioning |
| `app/progress.py` | State, progress, bookmarks, attempts, activity, sync (guest merge), reset |
| `app/validation.py` | Server-side validation of every input |
| `app/security.py` | CSRF guard, rate limiter, security headers / CSP |
| `app/errors.py` | Uniform JSON error format; no stack traces leak |

## 5. Data flows

### 5.1 Sign-in and guest merge

```mermaid
sequenceDiagram
  participant B as Browser (ProgressProvider)
  participant A as Flask
  participant D as SQLite
  B->>A: POST /api/auth/login {email, password}
  A->>D: SELECT user, check scrypt hash
  A-->>B: 200 {user} + Set-Cookie vlp_session (HttpOnly, SameSite=Lax)
  B->>B: source changes guest → user id
  alt guest data exists in localStorage
    B->>A: POST /api/me/sync {progress, bookmarks, attempts}
    A->>D: one transaction: upsert (completed wins), insert-or-ignore, append
    A-->>B: full state
    B->>B: remove guest data from localStorage
  else
    B->>A: GET /api/me/state
    A-->>B: progress, bookmarks, attempts (≤300), activity (≤100)
  end
```

### 5.2 Opening a lesson, completing it, answering practice

| Action | Client | Server |
|---|---|---|
| Open lesson | `recordVisit` → optimistic `in_progress` locally | `POST /api/me/activity {viewed}` → `INSERT OR IGNORE` progress (never downgrades "completed") + log activity |
| Mark complete | `setStatus(key,'completed')` | `PUT /api/me/progress/<key>` → upsert; logs one "completed" activity |
| Bookmark | `toggleBookmark` | `PUT` / `DELETE /api/me/bookmarks/<key>` (idempotent) |
| Answer a question | `recordAttempt` | `POST /api/me/attempts` |

Guests keep their data in IndexedDB: every change is one atomic transaction (so several tabs cannot overwrite each other), first written to a synchronous journal so it survives an immediate reload, with a `localStorage` snapshot (`vlp_guest_v1`) for the first paint. See [PROGRESS_PERSISTENCE.md §5](PROGRESS_PERSISTENCE.md#5-guests-safe-across-tabs-rebuilt-in-k-59) (K-59).

**Reliability (Batch 1).** Signed-in changes are shown immediately but are only reported as **saved** after the server confirms. Until then they wait in a per-user outbox in `localStorage`, which survives reloads and is retried with backoff. Rejected changes are rolled back and explained. A 401 logs the student out but keeps the outbox and sends it after they log in again. Retries cannot create duplicates (`client_id`). Full description: [PROGRESS_PERSISTENCE.md](PROGRESS_PERSISTENCE.md).

## 6. Authentication & authorization

- Passwords: `werkzeug.security.generate_password_hash` (scrypt by default). Never stored or returned in plain text.
- Session: Flask's signed cookie `vlp_session` holding `uid` and `sv` (session version); HttpOnly, SameSite=Lax, Secure in production; 14-day lifetime.
- **Session invalidation:** changing the password increments `users.session_version`, so every other session's `sv` no longer matches and is logged out (tested).
- **Authorization:** every `/api/me/*` route uses `@login_required`, and every query filters by `g.user["id"]`, so users can only touch their own rows (tested: `test_users_cannot_see_each_others_data`).
- **CSRF:** state-changing requests must send `X-Requested-With: VLP` and, if they have a body, `Content-Type: application/json`. Cross-site pages cannot add these without a CORS pre-flight, which the API never grants.
- **Rate limits:** login 10 failures per IP+email per 15 min (and 50 per IP); register 20 per IP per hour; password change 10 per 15 min.

## 7. Error handling & logging

| Where | Behaviour |
|---|---|
| Frontend render errors | `ErrorBoundary` around the routes shows a recovery panel; it resets when the URL changes |
| Bad visualization input | Field parsers return `{error}`; shown in an alert; never thrown |
| Runaway traces | `TraceLimitError` after 4,000 steps, shown as a message |
| API unreachable | `ApiError(status 0)` → `backendAvailable=false` → guest mode with an "Offline mode" indicator |
| API errors | JSON `{error: {message, fields}}`; field errors appear next to form inputs |
| Server exceptions | Logged with `app.logger.exception`; the client gets a generic "Internal server error." (tested) |

## 8. Deployment architecture

| Mode | How it runs | Verified |
|---|---|---|
| Development | `python backend/run.py` (Flask dev server :5000) + `npm run dev` (Vite :5173, proxies `/api`) | Yes |
| Preview / E2E | `npm run build` + `vite preview` (:4173, proxies `/api`) + Flask | Yes (Playwright) |
| Production (single origin) | `gunicorn -w 2 wsgi:app` with `VLP_ENV=production`, `VLP_SECRET_KEY`, `VLP_FRONTEND_DIST=../dist` behind a TLS reverse proxy | Yes on Linux (API, SPA deep links, Secure cookie, CSP checked in Chromium). TLS proxy not set up in this environment. |

Details: [Deployment guide](../12_DEPLOYMENT_AND_OPERATIONS/DEPLOYMENT.md).

## 9. Limitations of this architecture

- Unsent changes live in one browser until the server accepts them (see [PROGRESS_PERSISTENCE.md §8](PROGRESS_PERSISTENCE.md#8-remaining-limitations)).

- The in-memory rate limiter is per process: with `-w 2` each worker counts separately. A shared store such as Redis would be needed at scale.
- SQLite suits a single server; multiple servers need PostgreSQL/MySQL. The SQL is standard and parameterised, so porting is straightforward.
- Cookie sessions cannot be revoked one by one server-side (only all at once, via password change).
- Lesson content lives in JS modules, so authoring needs a developer. A CMS or JSON content pipeline would be a future step.
