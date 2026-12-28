# Performance Report

**All numbers were measured on 2026-12-21** in a Linux container (4 vCPU Intel Xeon @ 2.30 GHz), localhost only, no network latency. They show the *relative* cost of each part; they are **not** production benchmarks. Raw outputs: [`docs/17_EVIDENCE/stage1/`](../17_EVIDENCE/stage1/).

## 1. Bundle size (Vite production build)

| Asset | Raw | Gzip | Loaded when |
|---|---:|---:|---|
| Original prototype (single bundle, baseline) | 286.9 kB | 87.7 kB | always |
| Stage 1 before code-splitting | 594.7 kB | 179.8 kB | always |
| **Stage 1: `index` chunk** | 236.2 kB | **76.8 kB** | first visit |
| **Stage 1: `LessonPage` chunk** | 361.3 kB | 105.4 kB | first lesson opened |
| After Batch 4 (30 lessons): `LessonPage` chunk | 514.5 kB | 148.7 kB | first lesson opened — see K-39 |
| CSS | 30.3 kB | 7.0 kB | first visit |

Code-splitting (D-15) cut the first-visit JavaScript by **57%**. The lesson chunk is larger than the old prototype because it now contains 22 complete lessons (4 code listings each, practice, engine).

## 2. Page load (headless Chromium, cold cache, median of 5)

| Page | DOMContentLoaded | Load | JS downloaded (uncompressed) |
|---|---:|---:|---:|
| `/` | 74 ms | 75 ms | 230.7 kB |
| `/dsa` | 67 ms | 68 ms | 230.7 kB |
| `/dsa/sorting/bubble-sort` | 67 ms | 69 ms | 583.5 kB |
| `/dsa/sorting/bubble-sort?tab=visualize` | 69 ms | 70 ms | 583.5 kB |
| `/dashboard` | 68 ms | 69 ms | 230.7 kB |

Localhost has no network latency, so these numbers measure parse/render cost, not real-world download time. Script: `node scripts/perf/page_load.cjs`.

## 3. Trace generation (largest inputs the UI allows; 50 runs)

| Case | Steps | Median | Max |
|---|---:|---:|---:|
| Bubble sort, reversed, n = 12 | 156 | 0.20 ms | 1.50 ms |
| Insertion sort, reversed, n = 12 | 167 | 0.20 ms | 0.72 ms |
| Merge sort, n = 12 | 111 | 0.17 ms | 0.71 ms |
| Quick sort, sorted (worst case), n = 12 | 168 | 0.19 ms | 0.76 ms |
| Heap sort, n = 12 | 101 | 0.13 ms | 0.51 ms |
| Binary search, n = 12 | 8 | 0.01 ms | 0.09 ms |
| BFS, 8 nodes / 14 edges | 38 | 0.15 ms | 0.55 ms |
| DFS, 8 nodes / 14 edges | 53 | 0.18 ms | 0.58 ms |
| 0/1 knapsack, n = 5, W = 10 | 62 | 0.14 ms | 0.59 ms |
| Fibonacci (memo), n = 15 | 45 | 0.07 ms | 0.46 ms |
| Postorder traversal, 10 nodes | 40 | 0.11 ms | 0.39 ms |

Pre-recording a whole trace costs well under 2 ms, so recomputing on every input change is instant. Memory is bounded by `MAX_STEPS = 4000`. Script: `npm run perf:traces`.

## 4. API latency (Flask development server, 200 sequential requests each)

| Endpoint | Median | p95 | Max |
|---|---:|---:|---:|
| `GET /api/health` | 1.84 ms | 3.00 ms | 8.32 ms |
| `GET /api/auth/me` | 1.89 ms | 2.43 ms | 5.00 ms |
| `GET /api/me/state` (300 attempts stored) | 3.39 ms | 4.25 ms | 7.43 ms |
| `PUT /api/me/progress/<key>` | 3.17 ms | 4.41 ms | 15.60 ms |
| `POST /api/me/attempts` | 3.36 ms | 4.14 ms | 6.48 ms |
| `POST /api/auth/login` (single request) | 76.60 ms | – | – |

Login is the slowest call by design: scrypt password hashing is deliberately expensive to slow down brute-force attacks. Script: `python3 scripts/perf/api_latency.py`.

## 5. Database efficiency

- Every hot query uses a primary key or index: `progress`/`bookmarks` by `(user_id, lesson_key)`, `attempts`/`activity` by `(user_id, created_at DESC)`.
- `GET /state` returns bounded lists (300 attempts, 100 activity rows), and activity is pruned to 1,000 rows per user, so response size does not grow without limit.
- WAL journal mode lets reads continue during writes.

## 6. Not measured / limitations

- Concurrency and throughput under load (no load generator was used).
- Real network conditions (3G/4G) and real mobile CPUs.
- Long-session memory profiling in the browser.
