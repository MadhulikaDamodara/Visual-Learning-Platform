# Project Knowledge Index

Find the right document for a question.

| Question | Document |
|---|---|
| What is this project and what works? | [README](../../README.md), [Project overview](../00_PROJECT_OVERVIEW/README.md) |
| What did the original repository contain? | [Baseline report](01_BASELINE_REPORT.md), [Discovery report](REPOSITORY_DISCOVERY_REPORT.md) |
| Which requirements were met at the start / at the end? | [Gap analysis (baseline)](PROJECT_REQUIREMENTS_GAP_ANALYSIS.md), [Final report §3](../16_PROJECT_EVALUATION/FINAL_PROJECT_COMPLETION_REPORT.md#3-requirement-traceability-final) |
| What was planned, and what is its status? | [Implementation plan](IMPLEMENTATION_PLAN.md), [Tracker](PROJECT_IMPLEMENTATION_TRACKER.md), [Status](PROJECT_STATUS.md) |
| Why was X chosen? | [Decisions](PROJECT_DECISIONS.md), [Technology stack](../02_TECHNOLOGY_STACK/TECHNOLOGY_STACK.md) |
| What changed? | [Changelog](PROJECT_CHANGELOG.md), [History](../01_PROJECT_HISTORY/PROJECT_HISTORY.md) |
| How are progress and saving made reliable? What happens offline or when a session expires? | [Progress persistence](../03_SYSTEM_ARCHITECTURE/PROGRESS_PERSISTENCE.md) |
| What did the Stage 1 audit find, and what is fixed? | [Stage 1 audit report](STAGE1_AUDIT_REPORT.md) |
| How was multi-tab saving audited, and what was found? | [K-59 audit report](K59_AUDIT_REPORT.md) |
| Which execution engine, and what was measured? | [Phase 4 evaluation](PHASE4_PROVIDER_EVALUATION.md) |
| How will C++/Java run, and what limits apply? | [Code execution §10](../03_SYSTEM_ARCHITECTURE/CODE_EXECUTION.md#10-server-execution-foundation-phase-3), [API](../07_API_AND_INTEGRATIONS/API_REFERENCE.md#code-execution--apiexecution-phase-3) |
| How does running students' code work, and why is it safe? | [Code execution](../03_SYSTEM_ARCHITECTURE/CODE_EXECUTION.md), [approved plan](CODE_EXECUTION_PLAN.md) |
| How do mastery, predict mode, the comparison page, worked examples and fill-in-the-line questions work? | [Modules §10a](../05_MODULE_WISE_DOCUMENTATION/MODULES.md#10a-learning-experience-features-batch-5), [User guide](../10_UI_UX_AND_WORKFLOWS/USER_GUIDE.md) |
| How do I change a lesson's Python code without breaking fill-in-the-line questions? | Run `npm run build:fill-bank` ([README scripts](../../README.md#scripts)); the test in `src/lessons/batch5.test.jsx` tells you if the bank is stale |
| How is it built? | [Architecture](../03_SYSTEM_ARCHITECTURE/SYSTEM_ARCHITECTURE.md), [Codebase guide](../04_CODEBASE_UNDERSTANDING/CODEBASE_GUIDE.md), [Modules](../05_MODULE_WISE_DOCUMENTATION/MODULES.md) |
| Database / API | [Database](../06_DATABASE_AND_DATA/DATABASE.md), [API reference](../07_API_AND_INTEGRATIONS/API_REFERENCE.md) |
| Algorithms | [Algorithms & tracing](../08_ALGORITHMS_AND_CORE_CONCEPTS/ALGORITHMS.md) |
| How do I use it? | [User guide](../10_UI_UX_AND_WORKFLOWS/USER_GUIDE.md) |
| How is it tested, and is it secure and fast? | [Strategy](../11_TESTING_AND_QUALITY/TESTING_STRATEGY.md), [Cases](../11_TESTING_AND_QUALITY/TEST_CASES.md), [Execution](../11_TESTING_AND_QUALITY/TEST_EXECUTION_REPORT.md), [Security](../11_TESTING_AND_QUALITY/SECURITY_AUDIT.md), [Performance](../11_TESTING_AND_QUALITY/PERFORMANCE_REPORT.md), [Known issues](../11_TESTING_AND_QUALITY/KNOWN_ISSUES.md) |
| How do I deploy it? | [Deployment](../12_DEPLOYMENT_AND_OPERATIONS/DEPLOYMENT.md) |
| Who did what? | [Contribution record](../13_PERSONAL_CONTRIBUTION/CONTRIBUTION_RECORD.md) |
| How do I learn it / prepare for interviews? | [Learning roadmap](../14_LEARNING_AND_KNOWLEDGE/LEARNING_ROADMAP.md), [Interview guide](../15_INTERVIEW_PREPARATION/INTERVIEW_GUIDE.md) |
| Is it finished? | [Final completion report](../16_PROJECT_EVALUATION/FINAL_PROJECT_COMPLETION_REPORT.md) |
| Raw evidence | [`docs/17_EVIDENCE`](../17_EVIDENCE/) — baseline, stage 1 measurements, final-run logs, screenshots |

## Glossary

| Term | Meaning here |
|---|---|
| Tracer | Pure function `input → Step[]` that runs an algorithm and records it |
| Step | `{line, message, vars, state, counters}` snapshot |
| Marker | `//@key` / `#@key` comment linking a code line to steps |
| View | React component drawing one `step.state` |
| Interactive / Reading / Planned | Lesson statuses in the catalogue |
| Guest mode | Learning without an account; data in `localStorage` |
| Sync | Merging guest data into an account (`POST /api/me/sync`) |
| Session version | Counter that invalidates old sessions after a password change |
| Operation (op) | One change a student makes (progress, bookmark, attempt, visit) |
| Outbox | Per-user operations not yet confirmed by the server, one `localStorage` key each (`vlp_outbox_v1:<userId>:<opId>`, K-59) |
| Idempotency key / `client_id` | Browser-generated id that lets the server store a retried request only once |
| Rollback | Undoing an optimistic change the server rejected, by reloading server data |
| Seed / seeded RNG | A number that fixes a practice session's random inputs and option order (`createRng`) |
| Misconception distractor | A wrong option describing what a student with a typical misunderstanding would expect next |
| Complexity strip | The Visualize-tab line relating this input's measured work to the complexity formula (`src/lessons/complexity.js`) |
| Tombstone | Marker left in a linear-probing slot when a key is deleted, so later keys stay reachable |
