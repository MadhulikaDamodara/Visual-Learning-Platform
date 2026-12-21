# Contribution Record

**Purpose:** give an honest, verifiable account of who did what, so the project can be presented with integrity (for example in a viva, an interview or a portfolio).

## 1. What the git history proves

| Commit(s) | Git author | Content |
|---|---|---|
| `190eca5` (2026-06-22) | MadhulikaDamodara | Repository creation |
| `79e58bb`, `77b13a8` (2026-12-21) | Damodara Lakshmi Madhulika | The prototype "VisualCS v3": 25 files in one commit — curriculum outline (134 subtopics), 13 lessons of content (+8 in unused files), 8 animations, code editor calling Piston, localStorage progress, landing and topic pages |
| `420b74c` → later commits on `feature/stage1-mvp` | Claude (AI coding assistant, working in this session at the owner's request) | Discovery reports; the step-recording engine; 22 interactive lessons; Flask/SQLite backend; the test suites; bug fixes D-01…D-22; documentation |

Git **cannot** show how the prototype itself was produced: by hand, with tools, or copied from elsewhere. Only the owner knows that.

## 2. What you (the owner) should confirm yourself

Fill this in before presenting the project. Do not claim more than is true.

| Question | Your answer |
|---|---|
| Did you design the original curriculum (134 subtopics, 4 levels)? | |
| Did you write the prototype's code yourself, with an assistant, or from a template? | |
| Did you write the 13 original lesson contents? | |
| Which Stage 1 decisions did you make? (Visible ones: approving the plan; choosing "build from GitHub"; the brief's requirements and stack.) | |
| Which Stage 1 parts have you read, run and understood well enough to modify? (Use the exercises in the learning roadmap to check.) | |
| Did you test the platform manually? Which flows? | |

## 3. Suggested honest phrasing

> "I defined the requirements and curriculum for a visual DSA learning platform and built an early React prototype. I then worked with an AI coding assistant to re-architect it: a trace-recording visualization engine, 22 interactive lessons with synchronised code in four languages, a Flask/SQLite backend with authentication, and about 400 automated tests. I reviewed the design decisions, and I can explain and extend every module — for example, …"

Replace "…" with something you have actually done yourself, such as adding a lesson using the roadmap's exercise.

## 4. Why this matters

Interviewers and examiners often ask follow-up questions about the hardest parts (the progress race condition D-12, the trace engine, session invalidation). Being able to answer them is what demonstrates ownership. Work through [LEARNING_ROADMAP.md](../14_LEARNING_AND_KNOWLEDGE/LEARNING_ROADMAP.md) and the exercises before presenting.
