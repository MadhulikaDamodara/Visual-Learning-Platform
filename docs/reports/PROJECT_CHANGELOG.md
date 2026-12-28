# Changelog

All Stage 1 changes are on branch `feature/stage1-mvp` (local, not pushed).

## [4.29.2] — 2026-12-28 — Signed-proxy expiry: integers beyond the float range

### Fixed
- **`exp` larger than the float range** (for example `10**400` or `-(2**1024)`) made `math.isfinite` raise `OverflowError` inside `verify_proxy_signature` instead of returning a result. It needed a correctly signed token, so the signing secret. Integers are now compared exactly without conversion (they are always finite); only floats are checked for `NaN`/`Infinity`. The policy is unchanged: `exp` must be a number (not a boolean) strictly greater than the current time.

### Verified
- New tests: very large positive and negative integers, values just past the float range, extreme finite floats, an over-long digit string (Python's 4,300-digit parse limit gives `False`), and 4,000 signed payloads of unusual shapes checked against an independent statement of the policy. Eight of them fail on the previous verifier.

## [4.29.1] — 2026-12-28 — Hardened Netlify signed-proxy verification

### Security
- **`verify_proxy_signature` (`backend/app/security.py`) hardened** (security audit F-17):
  - **Expiry required:** `exp` must be present, a finite number (not a boolean) and in the future. A missing, malformed, non-numeric, `NaN`/`Infinity` or past `exp` is rejected; `exp` equal to the current time counts as expired.
  - **JSON objects only:** header and payload must decode to JSON objects. A header decoding to a list previously raised `AttributeError` (a 500) for any client.
  - **Strict decoding:** three non-empty segments of canonical base64url (no padding, no other characters, unused bits zero); a 32-byte signature; tokens over 4,096 characters are refused.
  - **Order:** the payload is parsed only after the signature is proven.
  - **Unchanged:** HS256 only, constant-time comparison (`hmac.compare_digest`), `"iss": "netlify"`, and `proxy_guard`, CSRF, rate limiting, sessions and client-address trust.
- **Netlify compatibility:** Netlify's documentation describes the token as an HS256 JWS in `x-nf-sign` but doesn't list its claims. Community reports and our emulator use `iss`, `exp` (short-lived), `site_url` (and `deploy_context`). Live verification remains the existing rollout step: `/api/health` through the site must show `"signed": true` before enforcement.

### Verified
- `backend/tests/test_proxy_signature.py`: valid Netlify-format tokens, missing/expired/non-numeric/non-finite `exp`, malformed tokens, wrong signatures and algorithms, wrong issuer, non-object JSON, non-canonical encodings, fuzzing (no exceptions), and app-level checks (no 500 on a crafted header; the guard and client-address trust reject unsigned, expired or `exp`-less tokens).
- 200 of 200 tokens minted with `scripts/netlify-emulator.mjs`'s own signing code verify; none with a wrong secret.

## [4.29.0] — 2026-12-27 — Python 3.11 minimum; crash test proves every kill

### Changed
- **Minimum Python is now 3.11** (README); Python 3.10, past end-of-life, is no longer supported. CI adds a Linux job running the backend suite on Python 3.11 and 3.12, in WAL and rollback-journal modes; the main job stays on 3.13. The diagnostics module keeps a harmless fallback for code-less exceptions, documented as unsupported.
- **Storage-check crash test redesigned.** A handshake means a writer can only commit on the parent's explicit command. Every kill happens inside a transaction proven open by an independent `SQLITE_BUSY` probe. In rollback mode SQLite must report a hot journal afterwards (`SQLITE_READONLY_ROLLBACK`). Recovery is checked after every kill: the uncommitted batch must be gone, the commit counter must equal the confirmed commits, and `quick_check` must pass.
- **Failing conditions:** handshake timeouts, unconfirmed kills and missing hot journals fail the check.
- **Unchanged:** the 12 kills and every existing check. New report fields: `attempted_kills`, `confirmed_in_transaction_kills`, `hot_journal_observations`, `kills_with_uncommitted_pages_in_database_file`, `handshake_failures`, `recoveries_verified`, `coverage_complete`, `kill_details`.

### Verified
- **Crash-test suite:** 12 tests covering handshake failures, a commit winning the race, hot-journal verdicts, a lost journal, and a writer whose parent disappears. They fail when the probe, the hot-journal rule, the writer's no-commit-on-end-of-input rule or the recovery check is removed.
- **Local storage check (rollback mode):** 12 of 12 kills confirmed in-transaction, with hot journals and verified recoveries, on a normal disk and with sync slowed by 10 ms.

## [4.28.1] — 2026-12-26 — SQLite error diagnostics (after the first PythonAnywhere storage check)

### Changed
- **SQLite error classification:** `app/dbdiag.py` classifies SQLite errors by their result code (`sqlite_errorcode`, primary code = `code & 0xFF`, extended codes included), never by message text. Only `SQLITE_BUSY` and `SQLITE_LOCKED` count as contention.
- **Rate limiter:** returns 503 `busy` only for contention, with the same response as before. An I/O, corruption, protocol or other database fault is now logged and raised (500) instead of being shown as "busy". On Python 3.10, whose exceptions carry no code, errors are labelled `unknown` and keep the previous response.
- **Run admission:** the same rule.
- **Logging:** each limiter failure is logged with its code and lock wait, and each database fault in a request with its route pattern, method, code and elapsed time. Nothing sensitive is logged: no passwords, secrets, cookies, e-mail or IP addresses, rate-limit keys or URLs with data. Best-effort limiter housekeeping errors are logged instead of silently ignored.
- **Storage check:** its report gains a `diagnostics` section with the server-side cause of each failed request, lock-wait and latency statistics, `crash_kills_before_first_commit`, SQLite compile options and the file-system type. Problem text names students as `w<worker>-t<thread>`, not by e-mail. Workload, seeds, timeouts and the pass rule are unchanged, and all existing report fields are kept.

### Not changed
- Timeouts, retries, concurrency, journal mode, sign-up defaults, WSGI settings and deployment configuration.

### Verified
- **Backend tests:** 356 in WAL mode and 356 in rollback-journal mode (322 existing + 34 new). The new tests fail if the old "everything is busy" rule, full-key logging or message-based classification is restored.
- **Other suites:** Vitest 1718; Playwright 130/130 each for the development suite, the Render topology and the PythonAnywhere WSGI file.
- **Reproduction:** with disk sync slowed by 10 ms locally, the report now names each failure as `SQLITE_BUSY` in the rate limiter, with its lock wait.

## [4.28.0] — 2026-12-26 — Free deployment option: Netlify + PythonAnywhere (prepared, not deployed)

### Added
- **`VLP_SQLITE_JOURNAL_MODE`:** `wal` (default, unchanged) or `delete` (rollback journal, for storage that may be a network file system). Applied to every connection the app opens. SQLite's answer is checked, so a mode it refuses stops the app instead of silently running in another mode; before this, a failed switch to WAL went unnoticed. `/api/health` reports the mode.
- **`VLP_REGISTRATION`:** `open` (default, unchanged) or `closed`. When closed, new accounts are refused (403, explained on the sign-up page) while existing accounts still log in. `/api/health` reports it.
- **Storage check, `backend/tools/storage_check.py`:** a one-time check of a new host's storage, using the real application code on its own test database:
  - concurrent students across several processes and threads;
  - every confirmed write compared after a restart;
  - writers killed in the middle of transactions;
  - `integrity_check` and `foreign_key_check`.

  It exits non-zero on any problem, and `--check-only` checks a backup read-only.
- **`deploy/pythonanywhere/wsgi.py`:** reads the secrets from a private file, refusing one others can read. It sets the rollback journal and starts with sign-ups closed and signature enforcement off.
- **`scripts/netlify-api-target.mjs`:** run first in the Netlify build. With `VLP_API_ORIGIN` set, it points the signed `/api/*` proxy at that https origin; without it, it changes nothing (the Render configuration is preserved). Malformed values fail the build.
- **Guide:** `docs/12_DEPLOYMENT_AND_OPERATIONS/PYTHONANYWHERE.md`, with a staged rollout: storage check → web app → signed proxy verified → signature enforced → sign-ups opened. It also covers monthly renewal, backups (web app disabled first), limits and troubleshooting.
- **CI:** the backend suite also runs in rollback-journal mode.

### Changed
- **Netlify build command:** `node scripts/netlify-api-target.mjs && npm run build && node scripts/netlify-postbuild.mjs`.
- **Development database cleanup:** `scripts/py.mjs` now also removes a leftover `-journal` file.

### Verified (locally, stand-ins for PythonAnywhere and Netlify)
- **Backend tests:** 322 in WAL mode and 322 in rollback-journal mode (283 existing + 39 new).
- **Rehearsal with the real WSGI file under one-worker uWSGI:** all three rollout stages, and the browser suite (130/130).
- **Client IP, timing and restart checks:** all pass.
- **Not verified:** PythonAnywhere's real storage, and Netlify's live signature and headers.

## [4.27.0] — 2026-12-25 — Deployment preparation: Netlify (frontend) + Render (API)

### Added
- **Netlify:** `netlify.toml` with the signed `/api/*` proxy to Render (one origin for the browser: first-party session cookie, unchanged CSRF design, no CORS), 404s for missing static files, the SPA fallback and Node 22.
- **Header generation:** `scripts/netlify-postbuild.mjs` writes `dist/_headers` with the SPA CSP, the sandboxed runner CSP and Pyodide CORS/caching, from the same sources Flask and Vite use. The rules don't overlap, because Netlify merges duplicate headers.
- **Render:** `render.yaml` (Blueprint) with gunicorn, a health check, a 1 GB persistent disk at `/var/data` (`VLP_DATABASE=/var/data/vlp.sqlite3`), a generated `VLP_SECRET_KEY`, and the proxy-signature settings.
- **Signed proxy in the backend:** `VLP_PROXY_SIGNATURE_SECRET` verifies Netlify's `X-Nf-Sign` (HS256: algorithm, signature, issuer and expiry checked). Only then is the client-address header trusted, so rate limits apply per student, not per proxy. `VLP_REQUIRE_PROXY_SIGNATURE=1` refuses API calls that bypass the site (`/api/health` exempt). `/api/health` reports the proxy status, without addresses. 8 new backend tests.
- **Local production tests:** `scripts/netlify-emulator.mjs`, `playwright.prod.config.js`, `scripts/prod-restart-check.mjs`. Guides: `docs/12_DEPLOYMENT_AND_OPERATIONS/NETLIFY_RENDER.md`, `docs/reports/DEPLOYMENT_READINESS.md`.

### Changed
- **Multiple origins:** `runnerCsp()` accepts several origins (the main site URL and a deploy URL).
- **Test base URLs:** three browser tests used the hard-coded development URL; they now use the configured base URL. The production project expects the stricter production CSP in one positive-control test.

### Verified (locally, production mode behind the Netlify stand-in)
- **Browser tests:** 130/130.
- **Audits:** 119/119 audit tests (112-lesson lifecycle, layout, keyboard, contrast, Pyodide against CPython).
- **Restart check:** 12/12; data and sessions survive an API restart, and direct API access is refused.

## [4.26.1] — 2026-12-25 — DSA acceptance review and execution audit

### Fixed
Seven defects were found by the audit (report: `docs/reports/DSA_EXECUTION_AUDIT.md`); all are fixed:
- **D-A3 (high):** some random trace questions expected an empty list, which can't be submitted.
- **D-A4 (medium):** choosing a preset equal to the current input didn't restart the player.
- **D-A5 (medium):** 8 lessons scrolled sideways on a phone.
- **D-A6 (medium):** labels on coloured tree nodes had low contrast (about 3.6:1).
- **D-A1 (low):** a balanced-brackets step highlighted no code line.
- **D-A2 (low):** bottom-up Fibonacci showed no result variable for n < 2.
- **D-A7 (low):** two listings printed differently across languages.

### Added
- **Audit harness:** `vitest.audit.config.js`, `src/audit/`, `e2e/dsa-audit*.spec.js` (run with `VLP_AUDIT=1`), `scripts/audit/`.
- **Evidence:** `docs/17_EVIDENCE/dsa-audit/`.

## [4.26.0] — 2026-12-25 — DSA milestone E: advanced data structures and techniques; DSA roadmap complete

### Added
- **Advanced data structures:**
  - treap (rotations by priority);
  - splay tree (zig, zig-zig and zig-zag access);
  - persistent segment tree (path copying, versions);
  - rope (weights, O(1) concatenation, indexing);
  - skip list (seeded coin flips, right-then-down search).
- **Advanced techniques:**
  - Mo's algorithm (offline distinct counts);
  - square-root decomposition (block sums);
  - centroid decomposition;
  - Euler tour (subtree ranges);
  - randomized quickselect (Las Vegas).
- **Correctness tests:**
  - treap shape against inserting by decreasing priority;
  - splay tree: BST order kept and the accessed key reaches the root;
  - every persistent version against copied arrays;
  - rope indexing, skip-list search and Mo's algorithm against direct computation;
  - square-root decomposition against a plain array;
  - centroid piece sizes and depth bound;
  - Euler-tour subtree sums against search;
  - quickselect against sorting, for any seed.
- **Every one of the 134 DSA subtopics is now interactive (112) or covered (22).** A new test asserts that none is left planned.

### Changed
- **Planned-lesson test:** the test of the "Planned lesson" page now uses a mocked catalogue (`src/pages/plannedLesson.test.jsx`), because no real DSA subtopic is planned any more. Its assertions are the same, and the browser test now checks instead that the catalogue shows no planned subtopic.
- **Dashboard test key:** the summary test uses an unknown key instead of a formerly planned one.
- **Home page wording:** the statistic reads "0 DSA subtopics still planned".
- **Stale README text:** "101 planned DSA subtopics" and "21 covered" are corrected.

### Fixed (before release)
- **Treap rotation steps:** my first version showed the finished tree at every rotation. It now rotates up through parent pointers, so each step shows the tree at that moment.

### Counts
- **Lessons:** 112 interactive lessons, 696 practice questions.
- **Listings:** 336/336 compile, run and agree.

## [4.25.0] — 2026-12-25 — DSA milestone D: matching and NP-complete problems

### Added
- **Matching:**
  - bipartite matching with augmenting paths (Kuhn);
  - Hopcroft–Karp (phases of shortest augmenting paths);
  - minimum vertex cover by König's theorem.
- **NP-complete problems:**
  - SAT with DPLL (unit propagation and backtracking);
  - maximum clique (Bron–Kerbosch);
  - Hamiltonian cycle (backtracking);
  - k-colouring (backtracking);
  - reductions between independent set, vertex cover and clique.
- **Covered link:** *Maximum Independent Set* now links to the vertex cover lesson, which teaches it as the complement of a minimum cover.
- **`GraphView`:** an optional two-column bipartite layout and vertex labels.
- **Correctness tests:** brute-force maximum matching, minimum cover and maximum independent set; all 2ⁿ assignments for SAT; brute-force cliques; every permutation for Hamiltonian cycles; every kⁿ colouring.

### Fixed (before release)
- **Preset descriptions:** my first descriptions of three presets ("needs backtracking", "after a conflict", "several phases") did not match what the traces actually did. I replaced them with inputs found by search that really show those behaviours.
- **König lesson:** its first default had a perfect matching, so the alternating search never ran; it is now a preset.
- **Step wording:** the König cover and reduction steps now list vertices in [ … ], so the predict questions can offer the wrong-rule options in the same wording.

### Counts
- **Lessons:** 102 interactive lessons, 636 practice questions.
- **Listings:** 306/306 compile, run and agree.

## [4.24.0] — 2026-12-25 — DSA milestone C: advanced DP and computational geometry

### Added
- **Closest pair of points:** divide and conquer with the strip step, using squared distances.
- **Digit DP:** counts the numbers ≤ N with a given digit sum.
- **DP optimisation:** the convex hull trick (monotone deque).
- **Segment intersection:** orientation tests on every pair, including touching and collinear overlap.
- **Polygon area:** the shoelace formula, with orientation from the sign.
- **Convex hull:** Andrew's monotone chain.
- **Sweep line:** horizontal–vertical segment intersections.
- **`PlaneView`:** a new coordinate-plane view for points, segments and polygons.
- **`pairsField`:** a new input field for signed `x:y` pairs.
- **Correctness tests:** brute force for closest pair, digit sums and the line minima; an exact parametric/projection test on 500 segment pairs, including collinear and touching ones; Pick's theorem for polygon areas; brute-force extreme points for the hull; all horizontal–vertical pairs for the sweep.

### Fixed (before release)
- **Polygon area:** the C++ listing printed `\n` into a raw string; I found it via the listing compiler.
- **Question id clash:** the segment-intersection ids now use `segx-`, because `seg-` already belonged to the segment-tree lesson.
- **Lost line ids:** the convex-hull-trick step data dropped line ids inside arrays. They are now stored as objects, so the predict question options name real lines.
- **Wrong answers in my drafts:** my first drafts of two answers (polygon area, sweep count) were wrong; the computed answer checks caught both before commit.

### Counts
- **Lessons:** 94 interactive lessons, 588 practice questions.
- **Listings:** 282/282 compile, run and agree.

## [4.23.0] — 2026-12-25 — DSA milestone B: advanced graphs and strings

### Added
- **Strongly connected components (Kosaraju):** finish order, then the reversed graph.
- **Bridges and articulation points:** Tarjan low-link, including the root rule.
- **Dinic's max flow:** BFS level graph and blocking flow; at most V phases.
- **Manacher:** longest palindromic substring in O(n).
- **Suffix array:** prefix doubling, plus LCP by Kasai.
- **Suffix tree:** compressed suffix trie built by insertion (naive O(n²), with Ukkonen explained), and pattern search by leaves.
- **Correctness tests:**
  - SCC against mutual reachability from a transitive closure;
  - bridges and articulation points against removing each edge or vertex and recounting;
  - Dinic against Edmonds–Karp;
  - Manacher against brute force;
  - suffix array against direct sorting, with LCP against brute force;
  - suffix tree occurrences against `indexOf`, with n + 1 leaves and ≤ 2n nodes.

### Fixed (before release)
- **Predict questions:** SCC step messages listed members as {…} sets, which the wording check cannot compare across set sizes, so the lesson only got questions for some random inputs. They now use [ … ] lists.
- **Bridge order:** bridges are listed in sorted order.

### Counts
- **Lessons:** 87 interactive lessons, 546 practice questions.
- **Listings:** 261/261 compile, run and agree.

## [4.22.0] — 2026-12-25 — DSA milestone A: advanced trees

### Added
- **Lowest common ancestor:** binary lifting; equalise the depths by bits, then jump both nodes. Binary lifting is now a covered link to this lesson.
- **AVL tree:** LL/RR/LR/RL rotations with balance factors.
- **Red-black tree:** recolouring and rotations by uncle colour, with red/black node colours that keep text readable.
- **Sparse table:** range minimum in O(1) with two overlapping blocks.
- **Heavy-light decomposition:** heavy chains and path sums by chain segments.
- **TreeView:** a general rooted tree or forest drawn from a parent array.
- **Correctness tests:**
  - LCA against naive climbing;
  - AVL and red-black against their full invariants plus key-set equality, including sorted inserts;
  - sparse table against `Math.min`;
  - HLD against naive path sums, with at most 2⌊log₂ n⌋ + 2 chain segments.

### Fixed (before release)
- **A wrong answer key:** my first HLD question claimed the path sum was 28. Its computed check rejected it; the real sum is 32.

### Counts
- **Lessons:** 80 interactive lessons, 21 covered subtopics, 504 practice questions.
- **Listings:** 240/240 compile, run and agree.

## [4.21.0] — 2026-12-24 — DSA batch 3i: hashing applications, recursion trees, job sequencing

### Added
- **Hash maps:** two sum in one pass (value → index; check before store).
- **Hash sets:** longest consecutive sequence (walk only from run starts).
- **Recursion trees:** naive vs memoised Fibonacci, with repeated subproblems highlighted.
  - Naive makes 2·fib(n + 1) − 1 calls; memoised makes 2n − 1.
  - Naive fib(n) calls fib(k) exactly fib(n − k + 1) times; a test checks this.
- **Job sequencing with deadlines:** greedy by profit, each job into the latest free slot.
- **Correctness tests:** two sum against brute-force pairs; longest run against a sort; call counts against recurrences; job sequencing against brute force over every subset.

### Counts
- **Lessons:** 75 interactive lessons, 474 practice questions.
- **Listings:** 225/225 compile, run and agree.

## [4.20.0] — 2026-12-24 — DSA batch 3h: circular lists, stack and deque applications

### Added
- **Circular linked list:** the Josephus elimination on a ring drawn as a circle.
- **Stack applications:** next greater element with a monotonic stack.
- **Infix → postfix:** the shunting-yard algorithm, with precedence and a right-associative ^, then postfix evaluation with a value stack. Malformed expressions get clear error messages.
- **Deque:** sliding-window maximum with a monotonic deque.
- **Correctness tests:**
  - Josephus against its recurrence and an array simulation;
  - next greater element and window maxima against brute force;
  - shunting-yard against an independent recursive-descent parser and JavaScript's own evaluation (400 random expressions).

### Fixed
- **Accessibility (all lessons that dim part of an array):** cells outside the active range were dimmed with 30% opacity, so their numbers failed WCAG AA contrast. The deque scan found it. They now use muted colours with readable text.
- **Practice variety:** the two infix questions now generate random expressions instead of picking from fixed lists.

### Counts
- **Lessons:** 71 interactive lessons, 450 practice questions.
- **Listings:** 213/213 compile, run and agree.

## [4.19.0] — 2026-12-24 — DSA batch 3g: graph basics and range trees

### Added
- **Graph representation:** an adjacency matrix and adjacency lists built edge by edge, then the neighbours of a vertex read both ways (V reads vs degree reads).
- **Connected components:** BFS from every unlabelled vertex.
- **Fenwick tree:** lowbit ranges; queries walk down, updates walk up; range sum = prefix(r) − prefix(l − 1).
- **Segment tree:** range-sum queries with inside/outside/split nodes, and point updates.
- **Correctness tests:**
  - representation equals the edge list;
  - components equal a separate union-find;
  - Fenwick and segment-tree answers equal naive sums;
  - every Fenwick cell equals its definition after an update.

### Fixed
- **Shift lesson (batch 3f):** its predict questions existed only for some random inputs, so the fairness test failed about one run in five. It now has realistic wrong options for every direction:
  - a 1 entering;
  - shifting two places;
  - shifting the wrong way;
  - rounding toward zero.
  - Verified with 15 repeats for the lesson and 10 for all 67 lessons.
- **Fenwick wrong options:** limited to wordings that real steps of the same trace use.

### Counts
- **Lessons:** 67 interactive lessons, 20 covered subtopics, 426 practice questions.
- **Listings:** 201/201 compile, run and agree.

## [4.18.0] — 2026-12-24 — DSA batch 3f: bit manipulation

### Added
- **Bitwise AND, OR, NOT and single-bit operations:** column-by-column AND/OR/XOR, plus get/set/clear/toggle with a one-bit mask. OR is a covered link to this lesson.
- **XOR tricks:** the single number among pairs, with the missing-number variant as a preset.
- **Shifts:** left shift with visible overflow; logical and arithmetic right shifts in 8-bit two's complement (−7 >> 1 = −4). Right shift is a covered link here.
- **Bitmasks:** every subset enumerated by counting 0 … 2ⁿ − 1, with those reaching a target sum marked.
- **BitsView:** fixed-width binary rows with bit positions.
- **Correctness tests:** checked against plain arithmetic, with no bit operators in the reference: base-2 digits, × 2ᵏ mod 256, ⌊x / 2ᵏ⌋, and an independent recursive subset count.

### Fixed (before release)
- **Grammar:** "1 subset sum to 11", caught by the browser test.

### Counts
- **Lessons:** 63 interactive lessons, 20 covered subtopics, 402 practice questions.
- **Listings:** 189/189 compile, run and agree.

## [4.17.0] — 2026-12-24 — DSA batch 3e: string matching

### Added
- **Naive pattern matching** (the baseline that shows the wasted work).
- **KMP:** the prefix function (lps) is built step by step, then a single pass over the text. A test checks it stays within 2n + 2m comparisons.
- **Rabin–Karp:** rolling hash (base 256, modulus 101); collisions are shown as spurious hits.
  - The preset "ju" vs "ab" is a real collision, checked by computing both hashes.
  - A test runs it with modulus 3 to force many collisions.
- **Z-algorithm** on pattern + "$" + text, with the reused Z-box made visible.
- **Correctness tests:** all four find exactly the occurrences `String.indexOf` finds (400 random cases). The prefix function and Z-array match their brute-force definitions.
- **String view:** the pattern is aligned under the text at each shift, with number rows for lps and Z.
- **Covered links:**
  - linked-list insertion and deletion → Singly Linked List;
  - trie autocomplete → the trie lesson;
  - divide-and-conquer binary search → Binary Search.

### Fixed (before release)
- **A false collision claim:** my first draft said "xb" collides with "ab" modulo 101. It does not (13 vs 84), and the question's computed check caught it. It was replaced by a verified collision.

### Counts
- **Lessons:** 59 interactive lessons, 18 covered subtopics, 378 practice questions.
- **Listings:** 177/177 compile, run and agree.

## [4.16.0] — 2026-12-24 — DSA batch 3d: advanced DP and greedy

### Added
- **Bitmask DP: the travelling salesman (Held–Karp).** The table is indexed by visited set × end city, and the best tour is reconstructed. It is checked against brute force over every tour.
- **Tree DP:** maximum-weight independent set ("house robber III"), with take and skip values per node and the chosen set highlighted. It is checked against brute force over every subset.
- **Fractional knapsack:** greedy by value per weight; at most one item is split. It is checked against the best fill over every item order.
- **Huffman coding:** priority-queue merges, code table and bit count. The tests check that the codes are prefix-free, that encoded text decodes back exactly, and that the bit count equals an independent two-queue Huffman's.
- **New input:** knapsack items written as `value:weight`.
- **Covered links:**
  - priority queue (Queue and Heap topics) → Min Heap;
  - max-heap → Heap Sort;
  - base case → the call-stack lesson.

### Counts
- **Lessons:** 55 interactive lessons, 14 covered subtopics, 354 practice questions.
- **Listings:** 165/165 compile, run and agree.

## [4.15.0] — 2026-12-24 — DSA batch 3c: MSTs, all-pairs paths, max flow; last reading lessons converted

### Added
- **Prim's MST** (array version), shown next to Kruskal; one practice question contrasts it with Dijkstra.
- **Floyd–Warshall**: the distance matrix is updated phase by phase, and negative cycles are detected.
- **Correctness tests:** Prim equals Kruskal; Floyd–Warshall equals Bellman–Ford from every source; binary tree equals direct recursion; string comparison equals the language's built-in comparison.

### Changed
- **Ford–Fulkerson** is now interactive: breadth-first augmenting paths (Edmonds–Karp), flow/capacity labels and the minimum cut.
  - A test proves max flow equals the brute-force minimum cut.
  - A constructed preset makes the second augmenting path cancel flow on a backward edge (also tested).
- **Binary Trees** is now interactive: build from level order with nulls, then a post-order pass for height, size and leaves.
- **String Operations** is now interactive: lexicographic comparison by character codes, and building with + (quadratic copying) vs a builder (linear).
- **Covered links:** Height & Depth → Binary Trees, Character Arrays → String Operations, Edmonds–Karp → Ford–Fulkerson.

### Removed
- **Reading lessons:** none are left, so the "reading" lesson type is retired. That removes its view, the prototype content file (`legacyContent.js`) and the legacy complexity table.
  - Old quiz answers stay valid on the server, and the batch 3b guard keeps them out of mastery.
  - The quiz-crash regression test now switches from Bubble Sort question 6 to Linear Search (5 questions).

### Counts
- **Lessons:** 51 interactive lessons, 10 covered subtopics, 330 practice questions.
- **Listings:** 153/153 compile, run and agree across the three languages.

## [4.14.0] — 2026-12-23 — DSA batch 3b: array fundamentals become interactive

### Changed
- **Interactive conversions:** Introduction, Traversal, Insertion and Deletion are now full interactive lessons, replacing their reading versions. Each covers:
  - memory addresses and dynamic-array doubling (amortised O(1) append);
  - one-pass sum/max and in-place reversal;
  - right-to-left shifting on insert and left shifting on delete, by index or by value.
- **Array Searching** is now "covered" by Linear Search (which links on to Binary Search), not duplicated.
- **Array view:** shows empty memory slots (dashed, read as "empty slot" by screen readers).

### Fixed
- **Mastery:** old quiz answers of a converted reading lesson (ids `lesson#index`) no longer count towards the new interactive lesson.
- **K-86 (intermittent Python runner test failures):** a race in the test helper, not the runner. The click could return before React removed the previous result, so the helper read the old status and then an emptied output. The helper now waits for the previous result to disappear. Verified 23 tests × 6 repeats = 138/138, and 2 full suites 119/119.

### Removed
- The array sandbox used only by the old reading lessons, and its unit test (the interactive lessons replace it).

## [4.13.0] — 2026-12-23 — DSA batch 3a: graph algorithms and interval DP

### Added
- **Union-find** (union by rank and path compression), with a new forest view.
- **Kruskal's MST**, including spanning forests for disconnected graphs.
- **Bellman–Ford**: negative weights, early stopping, negative-cycle detection; new directed weighted edge input `0>1:-2`.
- **Matrix-chain multiplication** (interval DP with the bracketing).
- **Correctness tests:** each tracer is checked against an independent reference — graph search, Prim, Floyd–Warshall, brute-force recursion. Results match the textbook examples (CLRS: 15,125; Bellman–Ford 0, 2, 7, 4, −2).
- **Covered:** memoization and tabulation → Fibonacci; divide-and-conquer merge/quick sort → the sorting lessons.

### Counts
- **Lessons:** 42 interactive, 8 reading, 6 covered; 150/150 listings compile and run.

## [4.12.0] — 2026-12-23 — DSA batch 2: four more interactive lessons

### Added
- **Trie** (insert, search, prefix matching).
- **Doubly linked list** (O(1) at both ends, backward traversal).
- **Cycle detection** in directed graphs (white/grey/black DFS).
- **Longest increasing subsequence** (O(n²) DP with reconstruction).
- **New views:** trie and doubly linked list.
- **"Covered" catalogue status:** a subtopic taught inside another lesson links there and is never counted twice (Trie › Search and Prefix Matching).
- **Correctness tests:** each tracer is checked on 300 random inputs against an independent reference (set/filter, array model, Kahn's algorithm, brute force).

### Counts
- **Lessons:** 38 interactive, 8 reading; 138/138 listings compile and run.

### Observed
- One full browser-suite run had a single failure in `e2e/python-execution.spec.js` (syntax-error test). It was not reproduced standalone or in two more full runs (114/114 each), and its details were not captured. Recorded as K-86.

## [4.11.0] — 2026-12-23 — DSA batch 1: four new interactive lessons

### Added
- **Longest common subsequence** (DP table with traceback).
- **Topological sort** (Kahn's algorithm, with cycle detection).
- **Dijkstra's shortest paths**, which replaces the Dijkstra reading lesson.
- **Activity selection**, the first greedy lesson, with presets that show why the other greedy rules fail.
- **Every new lesson has:**
  - the ten learning sections;
  - a step-recorded visualization with complexity;
  - code in pseudocode, Python, C++ and Java;
  - six practice questions with misconception-based wrong answers;
  - Try it.
- **Inputs and views:** weighted and directed edge inputs and graph rendering (weights, arrows); an interval timeline view.
- **Correctness tests:** each tracer is checked against an independent implementation on 200 random inputs (brute force for LCS and activity selection; Bellman–Ford for Dijkstra).

### Counts
- **Lessons:** 34 interactive, 8 reading; 126/126 listings compile and run.

## [4.10.0] — 2026-12-23 — Code execution Phase 6: lessons and coding exercises

### Added
- *Try it* tab on all 30 interactive lessons (the lesson's own Python/C++/Java code).
- Six coding exercises (array sum, linear search, binary search, one bubble pass, balanced brackets, Fibonacci DP) in Python, C++ and Java, with sample and hidden tests, hints and explanations; `/exercises` page; exercise at the end of each matching lesson's Practice tab.
- Results stored as `write-code` practice attempts (migration v5) and counted in mastery.
- Reference solutions verified locally (18/18) and on live Judge0 (C++/Java 12/12).

### Fixed
- `.btn-success` contrast (WCAG AA).
- Editor scroll area not keyboard-reachable (the editor now grows and wraps).

## [4.9.0] — 2026-12-23 — Code execution Phase 5: editor and workbench

### Added
- CodeMirror 6 editor (lazy, accessible palette, keyboard escape, text-area fallback).
- `CodeWorkbench` (Python/C++/Java, input, Run/Stop/Reset/Restart, drafts, results).
- `/playground` and a top-bar link; `/run/python` uses the workbench.
- Honest Stop message for engines that cannot kill a program.

### Removed
- Legacy browser-side Piston hook (`VITE_PISTON_URL`).

### Fixed
- CodeMirror's default colours failed WCAG AA contrast; replaced.

## [4.8.0] — 2026-12-23 — Code execution Phase 4: engine evaluation

### Added
- Judge0 1.13.1 and Piston (API v2) adapters.
- Hardened `deploy/judge0/` (compose, config template, secret generator) and `deploy/piston/`.
- `scripts/provider_gate.py` and a manual CI job `provider-gate-piston`.
- `ExecutionProvider.cleanup()` for engine-side retention; adapter tests against fake engines.
- [Evaluation report](PHASE4_PROVIDER_EVALUATION.md).

### Measured
- Judge0 live: conformance 26/26, all 78 C++/Java listings byte-identical, isolation, access control, retention, failure handling.
- Piston could not run here (cgroup v1 host).

### Not done
- No engine selected or deployed for production. No UI change.

## [4.7.0] — 2026-12-22 — Code execution Phase 3: server foundation

### Added
- `/api/execution` (languages, runs, run status, cancel) and a provider-neutral interface (`backend/app/execution/`).
- Mock provider (tests/dev only; executes nothing).
- Cross-process admission (per-user in flight, global slots, bounded queue) and migration v4 (`execution_runs`, `rate_limits`; no student content).
- Shared SQLite rate limiter (required in production), `VLP_TRUSTED_PROXIES`, configurable sign-up limit, circuit breaker, 24 h retention.
- Frontend `serverProvider.js`; C++/Java registry entries (reported "not available" with no engine).
- Conformance suite (13 C++/Java fixtures), SA-4 build scan (`npm run scan:dist`), `pip-audit` (dev); CI steps for both.

### Fixed
- Concurrent start-up migrations and the WAL switch could fail when several processes started together.

### Not included
- No real engine (Piston and Judge0 remain Phase 4 candidates). No UI change (Phase 5).

## [4.6.2] — 2026-12-22 — K-59 audit fixes

### Fixed ([audit report](K59_AUDIT_REPORT.md))
- **A1:** replay protection is a per-page sequence watermark (was the last 1,000 ids).
- **A2:** failed commits are retried in order, and the "not saved" banner stays until they succeed.
- **A3:** a closed IndexedDB connection is reopened.
- **A4:** a "blocked" open is no longer a failure.
- **A5:** open pages replay journals of tabs that closed meanwhile.
- **A6:** "Saving…" is shown until a change is durable.
- **A7:** a change made before the login check finished no longer vanishes from the screen.
- **A8:** sign-in never waits forever on failing guest storage.
- **O1:** the signed-in outbox is sent by one tab at a time (Web Lock), so an older change can never be re-sent after a newer one.

### Added
- `src/context/k59-audit.test.jsx` (14, simulated fault injection).
- `e2e/k59-audit.spec.js` (4, real-browser fault injection).
- `e2e/k59-signed-in.spec.js` (1).

## [4.6.1] — 2026-12-22 — K-59: multi-tab data integrity

### Fixed
- **K-59 (guest progress lost between tabs):**
  - Guest data now lives in IndexedDB (`src/context/guestStore.js`), and every change is one atomic readwrite transaction.
  - Changes are journaled synchronously first, so they survive an immediate reload or tab close; replays are applied at most once.
  - Bookmark toggles are decided inside the transaction.
  - The `localStorage` snapshot is revision-stamped, and existing data is imported automatically.
  - Browsers without IndexedDB use a single writer (Web Locks) or memory, with a message; never the racy pattern.
- **Same root cause in the signed-in outbox:** it now uses one `localStorage` key per op (old outboxes are migrated), so an unsent change can no longer be dropped by another tab.

### Added
- `src/context/k59.test.jsx` (23) and `e2e/k59.spec.js` (6), with a reproduction on the pre-fix build.
- `fake-indexeddb` (dev dependency) so unit tests run against spec-conformant IndexedDB.
- Save banner messages for "another tab is saving" and "no safe way to save".

### Changed
- Guest saving is asynchronous (milliseconds; the screen updates at once).
- Four unit tests were adapted to await the commit, with the same assertions.

## [4.6.0] — 2026-12-22 — Code execution Phase 2: Python in the browser

### Added
- **Execution architecture** (`src/execution/`): the language-neutral `ExecutionResult` contract, the language registry (Python), `ExecutionManager` (validation, lazy providers, never throws), and `useExecution`.
- **Sandboxed Python provider:** Pyodide 314.0.8, self-hosted and pinned, running in a module Worker inside an opaque-origin iframe (`public/runner/`). It has a runner CSP with no network except the Pyodide files, a validated message protocol (`protocol.js`), a private MessagePort, a 10 s time limit, a 64 K-character output limit, Stop, Restart, and memory-error restart.
- **Python runner preview page** at `/run/python`, not linked yet.
- **Serving:** `scripts/vite-plugin-pyodide.mjs` (dev, preview and build; `.br`/`.gz` copies); Flask serves `/pyodide/*` (types, compression, immutable caching, CORS) and `/runner/*` with the sandbox CSP.
- **Tests:** 45 unit, 5 pytest and 23 Playwright tests (SA-1/SA-2/SA-3 with positive controls), plus an accessibility scan.
- **Browser matrix prepared:** `VLP_BROWSERS=firefox,webkit,msedge` and a `python-browsers` CI job, not yet run.
- **Docs:** [CODE_EXECUTION.md](../03_SYSTEM_ARCHITECTURE/CODE_EXECUTION.md) and the approved [CODE_EXECUTION_PLAN.md](CODE_EXECUTION_PLAN.md).

### Changed
- Lint now covers `public/runner/`.
- The README documents `VLP_BROWSERS`, and `VITE_PISTON_URL` is marked legacy (removal in Phase 5).

## [4.5.0] — 2026-12-22 — Batch 5: learning experience (audit remediation)

### Added
- **ED-07** Worked example on every Learn tab: four snapshots of the lesson's own default trace (start, ⅓, ⅔, end), each scaled to fit its card. "Before this lesson" / "Builds towards" links (`src/lessons/prerequisites.js`, all 30 lessons, no cycles).
- **ED-04** Mastery: a lesson is mastered when at least 80 % of its questions were answered correctly **on their latest attempt**. Shown in the lesson header ("Mastery c/t" or "Mastered"), in the practice summary (with a "Mark lesson complete" button once mastered) and on the dashboard ("lessons mastered" card, per-topic count). The server returns the latest answer per question as `stats.latest`.
- **ED-06** "Predict before you step" in the visualizer: at steps where an honest misconception-based question exists, stepping forward first asks what happens next; Play is disabled while it is on; a running score is shown.
- **ED-05** `/compare`: two sorting algorithms step in lockstep on the same input (shared controls, presets, random input), plus a table of comparisons, moves and steps for all six sorts. Linked from every sorting lesson.
- **AU-09 (short-term)** "Fill in the missing line" questions in 23 lessons. `scripts/build_fill_line_bank.py` (`npm run build:fill-bank`) mutates the marked lines of each Python listing (flipped comparisons, off-by-one, mixed-up variables, `and`/`or`, stack/queue confusion, negation), **runs each mutated program**, and keeps a wrong option only if it compiles and changes the output, crashes or hangs. 57 lines in `src/practice/fillLineBank.json`; CI checks the bank is reproducible.
- **ED-10** Reading lessons: 16 more quiz questions (each of the 9 now has 3; 27 in total); Dijkstra (Python, Java, C++), array searching (Java, C++) and binary tree (Java) rewritten from minified one-liners into readable code with the same output.
- Tests: `src/lessons/batch5.test.jsx` (77, incl. a client–server contract test), mastery and `latest` tests in the context suites, `backend/tests/test_batch5.py` (8, incl. migration v3 and its rollback), `e2e/batch5.spec.js` (10), accessibility scans of `/compare` and a lesson's Learn tab.

### Changed
- Dashboard: "in progress" is labelled "opened, not completed" (it only means the lesson was opened).
- `QUESTION_COUNTS` in `src/data/lessonKeys.js` (needed for mastery) is checked against the real question counts by a test.
- The lesson-switching regression E2E test now reaches question 4 (the reading lesson it switches to has 3 questions instead of 1), keeping the original crash condition.
- Lessons now load in a shared `lessons` chunk used by the lesson and comparison pages.
- **Database migration v3**: `attempts.question_type` also allows `'fill-line'` (table rebuilt in one transaction; rows, ids, indexes and the id counter kept; tested rollback `db.ROLLBACK_V3`). The API accepts `"fill-line"`.

### Fixed (in new work, before completion)
- D-34 … D-41, see [TEST_EXECUTION_REPORT §9](../11_TESTING_AND_QUALITY/TEST_EXECUTION_REPORT.md#9-batch-5-learning-experience-run).

## [4.4.0] — 2026-12-22 — Batch 4: Stage 1 completeness (audit remediation)

### Added
- **AU-07** 8 interactive lessons (30 in total), each with 10 sections, a step-recorded visualization, code in pseudocode/Python/C++/Java with line notes, and 6 randomised practice questions with misconception-based options:
  - `hashing/hash-tables` (separate chaining), `hashing/collision-handling` (linear probing with tombstones)
  - `recursion/call-stack` (factorial, optional missing base case → stack overflow), `recursion/backtracking` (subset sum with pruning)
  - `strings/palindrome` (two pointers, optional cleaning), `strings/frequency-counting` (counts, anagrams)
  - `heap/min-heap` (priority queue), `heap/heapify` (bottom-up vs one-by-one)
- Tracers `src/algorithms/{hashing,recursion,strings,heaps}.js`; views `HashTableView`, `CallStackView`, `BacktrackView`, `StringView`.
- **AU-08** Complexity strip in the Visualize tab (`src/lessons/complexity.js`): time, space and this input's work vs the formula, for all 30 lessons.
- Tests: 21 tracer tests, 39 component tests, complexity-bound tests for 30 lessons, 4 Playwright tests, 6 more accessibility scans.

### Changed
- The `strings/palindrome` and `strings/frequency-counting` reading lessons were replaced by interactive ones (their quiz questions were kept); 9 reading lessons remain.
- Catalogue-count tests derive their expectations from `lessonKeys.js`.
- `createRng` now reuses `seededRandom` (same algorithm, one implementation).
- The AU-03 E2E test waits for network idle before simulating an expired session.

## [4.3.0] — 2026-12-22 — Batch 3: practice quality (audit remediation)

### Changed
- **ED-01** Practice is generated per session from a seed (`createRng`). All 22 predict-next and 19 tracing questions use new random inputs each time; answer options are reshuffled (find-the-error options keep code order, numbers stay ascending). **Practise again** starts a new session. Question ids, types and order are unchanged, so attempt history stays comparable.
- **ED-02** Predict-next wrong options come from lesson-specific misconceptions written in the tracer's wording; the opening/closing narration and real later steps are never used; ambiguous steps are rejected. Prompts now show the relevant state (array, stack, queue, list, call stack, DP rows).
- **ED-03** Predict-next hints quote the lesson's note for the current code line.
- `LessonPage` passes `lesson.practice` to `Practice` (which builds sessions); `lesson.practice(rng)` signature.

### Added
- `src/practice/checks.js`; `check(q)` on 16 more hand-written answers (31 of 88 now computed). Numeric checks compare with the option marked correct.
- Tests: `src/practice/batch3.test.jsx` (31, with independent reference implementations) and a per-lesson wrong-key test (22).

### Fixed
- **ED-09** Heap sort best case is O(n) (all keys equal), not O(n log n); `heap-mcq-3` no longer offers that true statement as a wrong option.

## [4.2.0] — 2026-12-22 — Batch 2: portability and hygiene (audit remediation)

### Fixed
- **AU-13 / DOC-5** `npm run test:backend`, `npm run verify:listings` and the Playwright API server used POSIX-only commands. They now run through `scripts/py.mjs` (plain Node), which finds the virtualenv's Python on Windows and elsewhere; `verify_listings.py` no longer depends on `npx`, `python3` or `./main`. README gives Windows Command Prompt and PowerShell steps.
- **AU-05** Phone/tablet Contents drawer is now a modal dialog: focus moves in and is trapped, the page behind is `inert`, Escape/backdrop/close restore focus, and widening the window closes it. Also fixed: the **closed** drawer's links were still reachable with Tab.
- **AU-06** Rate-limiter memory is bounded (60 s sweep of expired keys; 100,000-key LRU cap).

### Added
- **AU-12** Guest "Reset progress in this browser" on the Dashboard (confirmation; other tabs follow). `isEmpty` in the progress context.
- **AU-14** `.github/workflows/ci.yml` (Linux, Windows, macOS; lint, unit, build, backend, E2E; listings on Linux). Validated with actionlint; not yet run.
- Tests: 10 Vitest (`scripts/py.test.js`, `src/components/batch2.test.jsx`), 5 pytest (`backend/tests/test_batch2.py`), 2 Playwright (`e2e/batch2.spec.js`).

### Changed
- `npm run lint` also checks `scripts/`, `e2e/` and the config files (`.mjs` included).
- DOC-7: the audit finding was wrong (TC-C9 only had a trailing space).

- **AU-15** `LICENSE` (MIT, the owner's choice); `"license": "MIT"` in `package.json`.

## [4.1.0] — 2026-12-21 — Batch 1: data integrity (audit remediation)

### Fixed
- **AU-01** Failed saves were shown as saved and lost on reload. Every signed-in change now goes through a persistent per-user outbox, is shown as *Saving… / Not saved yet — will retry / Saved to your account*, and is retried with backoff (2/5/10/30/60 s, on reconnect, on tab focus, **Retry now**). Unsent changes survive reloads.
- **AU-02** Guest progress in several tabs overwrote each other. Guest changes are now read-modify-write on the latest stored data, and tabs sync through `storage` events.
- **AU-03** Expired sessions were not detected. Any 401 now logs the student out with an explanation, keeps their unsent changes, and sends them after they log in again (returning to the same page).
- **AU-04** Practice statistics were computed from the newest 300 attempts. The server now returns all-time SQL totals (`stats`), used by the dashboard and the "All-time on this lesson" line.
- **AU-16** No rollback or retry. Changes the server rejects are rolled back by reloading server data, with a message. Retries cannot duplicate data (`client_id` idempotency keys; coalescing per lesson).
- **DOC-1** Documentation overstated persistence reliability; corrected.

### Added
- `src/context/progressModel.js` (operations, outbox, guest read-modify-write, statistics), `src/components/SaveStatus.jsx` (banner + per-lesson indicator).
- API: optional `client_id` on `POST /api/me/attempts`, `POST /api/me/activity` and sync attempts (`{"duplicate": bool}` in responses); `stats` in `GET /api/me/state` and `POST /api/me/sync`.
- Database **migration v2** (nullable `client_id` columns, partial unique indexes, statistics index). Backward compatible; documented and tested rollback.
- Tests: 23 Vitest (`src/context/batch1.test.jsx`), 15 pytest (`backend/tests/test_batch1.py`), 8 Playwright (`e2e/batch1.spec.js`).
- Docs: [PROGRESS_PERSISTENCE.md](../03_SYSTEM_ARCHITECTURE/PROGRESS_PERSISTENCE.md); audit report with resolution status.

### Changed
- `AuthContext` exposes `sessionExpired` and `expireSession`; the login page explains an expired session.
- "Reset all progress" only clears the screen after the server confirms.
- The offline error text is now "Cannot reach the server." (the old text claimed browser-only saving, which is no longer accurate for signed-in users).
- Removed `syncError` (replaced by `saveStatus`, `error`, `pendingCount`, `isPending`, `retryNow`).

## [4.0.0] — 2026-12-21 — Stage 1

### Added
- Visualization engine: `trace.js`, `usePlayer.js`, `Visualizer.jsx`, `CodePanel.jsx`, `codeMarkers.js`, `inputs.js`, `fields.js` and 10 views.
- 22 interactive lessons with tracers, 10 content sections, code in pseudocode/Python/C++/Java, line notes, and 131 practice questions.
- Practice engine with 5 question types, hints, scoring and attempt history.
- Flask + SQLite backend (`backend/`): 17 endpoints for auth, profile, password change, account deletion, progress, bookmarks, attempts, activity, guest sync and reset; versioned migrations; CSRF guard; rate limiting; security headers.
- Auth and progress contexts with guest mode, legacy-progress migration and account merge.
- Pages: Login, Register, Dashboard, Profile, NotFound; Learn/Visualize/Practice tabs; Reading and Planned lesson views; accessible `ProgressBar`.
- Tests: Vitest (306), pytest (60), Playwright (31, incl. responsive and axe), code-listing verifier (99 listings); coverage tooling; ESLint config.
- Performance scripts (`scripts/perf/`); production entry point (`wsgi.py`, `requirements-prod.txt`).
- Documentation: README and the `docs/` folders 00–17.

### Changed
- Dependencies: Vite 8.4, @vitejs/plugin-react 6.3, React Router 7.18, React 18.3; added lucide-react.
- Styling moved from inline styles to `src/styles/app.css` (design tokens, responsive breakpoints, reduced motion). Level colours darkened for contrast.
- Catalogue statuses (Interactive / Reading / Planned) computed from data; all headline numbers derived from it.
- Lesson pages lazy-loaded (initial JS 179.8 → 76.7 kB gzip).
- 11 prototype lessons consolidated into `src/data/legacyContent.js`; Dijkstra examples now use the same graph in all languages; two C++ listings fixed.

### Removed
- `GenericSim` placeholder ("Operation 1–4") and the misleading "134 interactive subtopics" claims.
- `SimulationPanel.jsx` (array/stack/linked-list/hashing sandboxes moved to `components/sandboxes/Sandboxes.jsx`; sorting/searching/BST animations superseded by tracers).
- `CodeEditor.jsx`, `Quiz.jsx`, `SubtopicPage.jsx`, `hooks/useProgress.js`, `data/content.js`, the old `data/curriculum.js` and `data/remainingTopics.js` (content migrated first).
- Navbar "soon" links that pointed to `#`.

### Fixed
D-01 … D-22: see the [defect register](../11_TESTING_AND_QUALITY/TEST_EXECUTION_REPORT.md#3-defects-found-and-fixed-during-stage-1).

## [3.0.0] — prototype (commit `77b13a8`)
Frontend-only "VisualCS" prototype. See [01_BASELINE_REPORT.md](01_BASELINE_REPORT.md).
