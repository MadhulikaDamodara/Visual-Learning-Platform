# Known Issues and Limitations

No automated test fails. Everything below is a scope limit, a deliberate trade-off, or something this environment could not verify.

## Scope (not implemented)

| ID | Item | Status | Notes |
|---|---|---|---|
| K-01 | 101 of the 134 DSA subtopics have no content | Planned | Labelled "Planned" in the UI; no fake content is shown |
| K-02 | 11 "reading" lessons have no step-recorded visualization | Partial | Explanation, code and quiz only; some have free-play sandboxes |
| K-03 | DBMS, OS, Computer Networks, Mathematics, AI/ML subjects | Not implemented | Shown as "Planned" on the home page |
| K-04 | AI tutor (explanations, hints, recommendations) | Not implemented | No paid API used. Hints and explanations are authored per question |
| K-05 | Password reset / email verification | Not implemented | Needs an email service |
| K-06 | Teacher/classroom features, analytics beyond the personal dashboard | Not implemented | Stage 5 in the roadmap |
| K-07 | Live code execution | Optional, off | Needs a self-hosted Piston server (`VITE_PISTON_URL`). The public Piston API returns 401 since 15 Feb 2026 |

## Technical limitations

| ID | Limitation | Impact | Possible fix |
|---|---|---|---|
| K-10 | Rate limiter is in memory, per process | Limits are per worker and reset on restart | Redis-backed limiter |
| K-11 | Cookie sessions cannot be revoked individually | A stolen cookie stays valid until expiry (14 days) or a password change | Server-side session table |
| K-12 | SQLite | Single-server deployments only | PostgreSQL; the SQL is portable |
| K-13 | Inputs are capped (e.g. ≤ 12 array elements, ≤ 8 graph nodes) | Larger inputs would be unreadable on screen | Intentional |
| K-14 | Graph layout is a fixed circle | Dense graphs can have crossing edges | Force-directed layout |
| K-15 | Lesson content lives in JS modules | Authoring needs a developer | JSON/CMS content pipeline |
| K-16 | Guest progress is per browser until sign-in | Expected | Sign in to sync |
| K-17 | Attempts list in `/state` is capped at 300 and activity at 100 | Older history is not shown (attempts are still stored) | Pagination endpoint |

## Verification gaps

| ID | Gap | Reason |
|---|---|---|
| K-20 | Only tested in Chromium | Firefox/Safari not installed here |
| K-21 | No manual screen-reader test | Automated axe scans + semantic HTML only |
| K-22 | No load testing | No infrastructure; latency measured on one machine |
| K-23 | HTTPS / reverse proxy not exercised | Not available in this environment |
| K-24 | Windows commands in the README (`.venv\Scripts\activate`) | Not run here (Linux environment) |
| K-25 | Educational effectiveness | Needs real students and evaluation |
