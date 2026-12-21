# Interview Preparation

Every answer here is based on the actual implementation. Before using an answer, check the [contribution record](../13_PERSONAL_CONTRIBUTION/CONTRIBUTION_RECORD.md) and describe your own role truthfully.

## 1. Two-minute explanation

> "Visual Learning Platform is a web app that teaches data structures and algorithms by letting students watch the **real** algorithm run on their own input. Instead of a pre-made animation, each algorithm is a pure function that runs once and **records every step** — the data structure, the variables, counters, the line of code, and a sentence explaining why. A player then moves through those steps, so students can play, pause and step **backwards**, and the code is highlighted in sync in pseudocode, Python, C++ and Java.
>
> There are 22 complete lessons — sorting, searching, stacks, queues, linked lists, BSTs, BFS/DFS and dynamic programming — each with ten learning sections and practice questions like 'predict the next step' whose answers are generated from the same traces.
>
> The frontend is React with Vite. The backend is Flask with SQLite for accounts, progress, bookmarks and practice history; guests use localStorage and their progress merges on sign-up. It has around 400 automated tests across Vitest, pytest and Playwright, including accessibility scans, and a script compiles and runs every code listing in C++, Java and Python."

## 2. Five-minute explanation (structure)

1. **Problem** (30 s): static animations can't step back, use your data or connect to code.
2. **Key idea** (60 s): trace recording. Show the Step object and the `//@compare` code markers.
3. **Architecture** (60 s): browser does all algorithm work; Flask stores user data only; diagram from `SYSTEM_ARCHITECTURE.md`.
4. **Practice** (45 s): five question types; answers generated from tracers or verified by `check()`.
5. **Quality** (60 s): test layers and oracles; three real bugs found by tests (D-02 crash, D-12 data-loss race, D-13 inconsistent legacy examples).
6. **Limits & next steps** (45 s): 22 of 134 lessons; no AI tutor yet; SQLite/single server; next: more lessons, tutor hints, CI.

## 3. Technical deep-dive questions (with answers)

**Q: Why record steps instead of animating directly?**
A: Animation inside the algorithm (sleep, draw, sleep) loses the past, so step-back is impossible, and it couples timing to logic. Recording makes the algorithm a pure function `input → Step[]`. Playback is just an index, so step-back, scrubbing and speed changes are trivial. It is also testable: we assert the final step equals a reference result.

**Q: How do you keep the code highlight correct in four languages?**
A: Every listing marks lines with a comment like `//@compare`. A regex strips the markers and builds `lineMap`. Each step has `line: 'compare'`. A test checks that every step's key exists in all four listings and has an explanation, so a missing marker fails the build.

**Q: What is the memory cost of storing all steps?**
A: Each step stores a deep copy of a small state. Inputs are capped (≤12 array elements, ≤8 graph nodes), the largest trace is about 170 steps, and there is a hard limit of 4,000 steps. Generating the largest traces takes under 2 ms (measured).

**Q: How are passwords stored?**
A: With Werkzeug's `generate_password_hash`, which uses scrypt with a random salt; only the hash is stored. Login uses `check_password_hash`. For an unknown email we still check against a dummy hash, so response time doesn't reveal which emails exist.

**Q: How do sessions work, and how do you log out other devices?**
A: Flask's signed cookie stores the user id and a `session_version`. It is HttpOnly, SameSite=Lax, and Secure in production. Changing the password increments `session_version` in the database. Other sessions still carry the old version, so `load_current_user` rejects them.

**Q: How do you prevent CSRF without tokens?**
A: Every state-changing request must carry `X-Requested-With: VLP` and a JSON content type when it has a body. A cross-site page cannot add custom headers or send JSON to another origin without a CORS pre-flight, and the API never grants one. SameSite=Lax cookies add another layer.

**Q: Tell me about a hard bug.**
A: (D-12) An end-to-end test failed intermittently (3 of 6 full-suite runs). On a second device, a lesson the user had completed sometimes showed as not completed. Root cause: when the lesson page's code loaded *after* the login check but *before* the user's progress arrived, the client believed the lesson was new and sent `in_progress`, which overwrote `completed` on the server. A flaky test was revealing a real data-loss race. Fix: opening a lesson now calls an endpoint that does `INSERT OR IGNORE`, so the server never downgrades a completion. I added a backend regression test, and the E2E suite then passed five runs in a row.

**Q: How do you know the algorithms are correct?**
A: Independent oracles: built-in sort over 200 seeded random arrays per algorithm, brute force for knapsack and window sums, Floyd–Warshall for BFS distances, a model set for BST operations, and exact counter comparison against a reference bubble sort. All 99 code listings are compiled and executed.

**Q: Why SQLite and raw SQL rather than an ORM?**
A: Five tables and simple queries. Parameterised SQL is explicit and easy to audit for injection. SQLite needs no server. Moving to PostgreSQL later is straightforward because the SQL is standard.

**Q: How does guest progress merge into an account?**
A: On sign-in, the client posts its localStorage data to `/api/me/sync`. In one transaction the server upserts progress with "completed wins", unions bookmarks and appends attempts; one invalid item rolls back everything. Then the client deletes the local copy.

**Q: What did you do for accessibility?**
A: Semantic roles (tabs, progressbars, radio groups), labels on icon buttons, visible focus, keyboard control of the player, `aria-live` step messages, and `prefers-reduced-motion`. axe-core scans run on 11 pages in the test suite; they found contrast and ARIA problems, which were fixed.

**Q: How would you scale it?**
A: The learning engine already runs client-side, so the server load is small. Next steps: PostgreSQL, a Redis-backed rate limiter shared by workers, a server-side session store if individual revocation is needed, and a CDN for static assets.

## 4. Follow-up questions to prepare yourself for

- Walk me through `traceQuickSort`. What is the invariant of `i` in Lomuto partition?
- Why is merge sort stable here? Which character in the code guarantees it? (`<=`)
- Why does BFS mark a vertex visited when it is enqueued rather than dequeued?
- What does `INSERT ... ON CONFLICT DO UPDATE ... WHERE progress.status <> 'completed'` do?
- What is the difference between `useEffect` and adjusting state during render, and why did the linter flag effects?
- What would break if `snapshot()` did a shallow copy?
- What's pseudo-polynomial about knapsack's O(n·W)?

## 5. Honest limitations to state confidently

- 22 of 134 planned DSA lessons are interactive; 11 are reading-only; the rest are planned and labelled as such.
- Other subjects and the AI tutor are not implemented.
- Tested in Chromium only; no load testing; HTTPS proxy not exercised.
- In-memory rate limiting and cookie sessions are single-server simplifications.
