# Phase 2 — Requirements vs Implementation: Gap Analysis

**Date:** 2026-12-21
**Baseline:** `main` @ `77b13a8` (GitHub). See `01_BASELINE_REPORT.md` §5: the brief describes features that are not in this repository.

**Status legend**

| Status | Meaning |
|---|---|
| ✅ Complete & verified | Exists and was confirmed to work in this session |
| 🟦 Implemented, unverified | Code exists but could not be tested here |
| 🟨 Partial | Some of the requirement exists |
| ❌ Not implemented | No code exists |
| ⛔ Blocked | Cannot proceed without something external |
| ➖ Not applicable | Out of scope for the current stage |

---

## 1. Requirement traceability matrix

### A. Interactive Visualization Engine

| ID | Requirement | Exists in repo | Files | Status | Gap |
|---|---|---|---|---|---|
| A-01 | Real execution with **recorded** states (not decorative animation) | Animations computed live; nothing recorded | `SimulationPanel.jsx` | 🟨 | Need a step-recording engine |
| A-02 | Play | "▶ Sort" / "▶ Search" start a run | `SortingSim`, `SearchingSim` | 🟨 | Not resumable |
| A-03 | Pause | Only "Stop", which abandons the run | `SortingSim` | ❌ | |
| A-04 | Step forward | — | — | ❌ | Brief says "tested"; not in this repo |
| A-05 | Step backward | — | — | ❌ | Impossible without recorded states |
| A-06 | Reset | "New" makes a new random array; DS sims have Reset | various | 🟨 | No reset-to-start of the same input |
| A-07 | Speed control | Slider in `SortingSim` | `SortingSim` | 🟨 | Ignored mid-run (closure bug); other sims have fixed speed |
| A-08 | Custom input | DS sims accept values; sort/search don't accept arrays | various | 🟨 | |
| A-09 | Random input | Sorting, linear search | `SortingSim`, `SearchingSim` | 🟨 | |
| A-10 | Preset examples | — | — | ❌ | (e.g. sorted, reversed, duplicates) |
| A-11 | Current step number / operation | Message line only | all sims | 🟨 | |
| A-12 | Variables panel (i, j, lo, hi, mid…) | lo/hi/mid labels in binary search only | `SearchingSim` | 🟨 | |
| A-13 | Comparison / swap counters | — | — | ❌ | |
| A-14 | Explanation of current operation | Short messages | all sims | 🟨 | Not "why", only "what" |
| A-15 | Complexity shown with visualization | Separate table section | `ComplexityTable.jsx` | 🟨 | |
| A-16 | Visualization coverage across DSA | 8 real sims covering 40 subtopics' topics; 94 subtopics get a placeholder | `SimulationPanel.jsx` | 🟨 | `GenericSim` is a fake implementation and must be removed |

### B. Synchronized Code Viewer

| ID | Requirement | Exists | Files | Status | Gap |
|---|---|---|---|---|---|
| B-01 | Show source code | C++/Java/Python textarea | `CodeEditor.jsx` | ✅ (13 lessons) | |
| B-02 | Show pseudocode | — | — | ❌ | |
| B-03 | Highlight current line | — | — | ❌ | |
| B-04 | Sync highlight with visualization | — | — | ❌ | |
| B-05 | Explain current line | — | — | ❌ | |
| B-06 | Show variable values next to code | — | — | ❌ | |
| B-07 | Multiple language views | 3 languages | `CodeEditor.jsx` | ✅ | Editor state goes stale on navigation (bug) |
| B-08 | Run code (repo feature, not in brief) | Piston public API | `useCodeRunner.js` | ❌ | **Verified broken:** public API returns HTTP 401 (whitelist-only since 15 Feb 2026) |

### C. Guided Learning Module

| ID | Requirement | Exists | Status | Gap |
|---|---|---|---|---|
| C-01 | Introduction & definition | `explanation` | 🟨 13/134 | |
| C-02 | Motivation & real-world applications | `realWorld` | 🟨 13/134 | |
| C-03 | Fundamental concepts | `keyPoints` | 🟨 13/134 | |
| C-04 | Step-by-step working | inside `explanation` for some | 🟨 | |
| C-05 | Interactive visualization | see A | 🟨 | |
| C-06 | Code and pseudocode | code only | 🟨 | |
| C-07 | Time & space complexity | `complexity` | 🟨 13/134 | |
| C-08 | Advantages & limitations | — | ❌ | No field in the schema |
| C-09 | Common mistakes & misconceptions | — | ❌ | No field in the schema |
| C-10 | Practice & assessment | 1–2 MCQs | 🟨 | |
| C-11 | Structured Learn → Visualize → Practise flow | Single long scroll page | 🟨 | Brief mentions tabs; not in repo |

### D. Practice & Assessment

| ID | Requirement | Status | Notes |
|---|---|---|---|
| D-01 | Multiple-choice questions | 🟨 | Works, but **crashes the app** on lesson change (verified) |
| D-02 | Predict-the-next-step | ❌ | Could be generated automatically from recorded traces |
| D-03 | Predict-the-output | ❌ | |
| D-04 | Algorithm tracing exercises | ❌ | |
| D-05 | Find-the-error | ❌ | |
| D-06 | Conceptual questions | 🟨 | MCQs are conceptual |
| D-07 | Practical exercises | ❌ | |
| D-08 | Hints | ❌ | |
| D-09 | Immediate feedback & explanations | ✅ | Explanation shown after answering |
| D-10 | Attempt tracking | ❌ | Score is discarded |
| D-11 | Progress evaluation | ❌ | |

### E. User Management & Dashboard

| ID | Requirement | Status | Notes |
|---|---|---|---|
| E-01 | Registration | ❌ | Brief says tested; **not in repo** |
| E-02 | Login / logout / session | ❌ | Same |
| E-03 | User profile | ❌ | |
| E-04 | Personalised dashboard | ❌ | |
| E-05 | Learning progress | 🟨 | `localStorage` only; sidebar stale bug |
| E-06 | Completed topics | 🟨 | One-way; no un-mark |
| E-07 | Bookmarks | ❌ | Brief says tested; **not in repo** |
| E-08 | Learning history | ❌ | |
| E-09 | Practice attempts & results | ❌ | |
| E-10 | Topic-wise progress indicators | ✅ | Progress bars on topic cards and sidebar |
| E-11 | Persist across sessions **and devices** | ❌ | Needs a backend |

### F. UI / UX

| ID | Requirement | Status | Notes |
|---|---|---|---|
| F-01 | Professional, modern design | 🟨 | Clean on desktop; inline styles everywhere |
| F-02 | Responsive (desktop / tablet / mobile) | ❌ | Broken at 390 px (verified) |
| F-03 | Intuitive navigation | 🟨 | TopicPage unreachable; breadcrumb wrong; no 404 |
| F-04 | Consistent visual language | 🟨 | |
| F-05 | Accessible interactions | ❌ | No focus styles, low contrast, no ARIA |
| F-06 | Functional buttons and controls | 🟨 | `GenericSim` buttons and "soon" links do nothing |
| F-07 | No dead links, fake stats or misleading placeholders | ❌ | "134 interactive subtopics", "Operation 1–4", "#" links |

### G. AI Tutor (future)

| ID | Requirement | Status | Notes |
|---|---|---|---|
| G-01…G-06 | Explain, hint, Q&A, gap detection, recommendations, personalised paths | ❌ | Long-term. Must not require a paid API for the core platform. |

### Non-functional and engineering requirements

| ID | Requirement | Status | Notes |
|---|---|---|---|
| N-01 | Project installs from a fresh clone | ❌ | `npm ci` fails (verified) |
| N-02 | Automated tests | ❌ | None exist |
| N-03 | Secure authentication, validation, session handling | ❌ | No auth exists |
| N-04 | Dependency vulnerabilities addressed | ❌ | 9 findings incl. 1 critical |
| N-05 | Error handling (error boundary, API errors) | ❌ | One bad render blanks the app |
| N-06 | Documentation | 🟨 | README only, partly inaccurate |
| N-07 | Deployment configuration | ❌ | |

### Stage coverage (long-term subjects)

| Subject | Status |
|---|---|
| DSA | 🟨 Catalogue complete; ~10% content; 8 real (non-steppable) sims |
| DBMS, OS, Computer Networks, Mathematics, AI/ML | ❌ Shown as "Coming Soon" cards only (honestly labelled) |

---

## 2. Deviations between the brief and the repository

1. **Backend, authentication, database, dashboard, bookmarks, tabs, step controls, Lucide, and the test suite** are described as existing and tested but are absent. (Biggest deviation; needs your input.)
2. The brief's product is a **guided learning environment with accounts**. The repo is a **public, no-sign-up reference site** ("Free forever, no sign-up").
3. The repo adds **live code execution** (Piston), which the brief doesn't require. It depends on a third-party service that is **no longer publicly available** (verified HTTP 401).
4. The repo's curriculum is very broad (134 subtopics up to "Competitive"), but the depth is thin. The brief explicitly prefers **"a strong and complete DSA learning experience"** first.

## 3. Summary scorecard

| Area | Complete & verified | Partial | Not implemented |
|---|---:|---:|---:|
| A. Visualization (16) | 0 | 11 | 5 |
| B. Code viewer (8) | 2 | 0 | 6 |
| C. Guided learning (11) | 0 | 9 | 2 |
| D. Practice (11) | 1 | 2 | 8 |
| E. Users & dashboard (11) | 1 | 2 | 8 |
| F. UI/UX (7) | 0 | 4 | 3 |
| N. Engineering (7) | 0 | 1 | 6 |

**Overall:** the repository meets **4 of 71** tracked requirements in full. Most of the rest are partial or missing. The core gap is not polish: it is the **visualization engine design**, the **backend/user layer**, and **lesson depth**.
