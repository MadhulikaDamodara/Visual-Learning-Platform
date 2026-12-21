# Technology Stack

The project brief asked to keep the existing stack unless there was a justified reason to change it. Every addition below was either named in the brief or needed to fix a verified problem.

| Layer | Technology | Version | Why |
|---|---|---|---|
| UI | React | 18.3 | Existing; component model fits views that are pure functions of state |
| Routing | React Router | 7.18 | Was 6.x. **Upgraded** because v6 has unpatched high-severity advisories (open redirect, ReDoS). Declarative API unchanged |
| Build / dev server | Vite | 8.4 | Existing (was 8.1, with a critical advisory). Dev proxy for `/api` |
| React plugin | @vitejs/plugin-react | 6.3 | Was 4.x, which **cannot install** with Vite 8 (D-01) |
| Icons | lucide-react | 1.94 | Named in the brief; accessible SVG icons for player controls |
| Styling | Plain CSS with custom properties | — | Brief: "CSS". One design-system file instead of inline styles |
| Backend | Python + Flask | 3.13 / 3.1.3 | Named in the brief. Small, explicit, easy to explain |
| Password hashing / utilities | Werkzeug | 3.1.9 | Ships with Flask; scrypt hashing |
| Database | SQLite (Python `sqlite3`) | 3.x | Named in the brief; zero setup; no ORM needed for 5 tables |
| Unit tests | Vitest + React Testing Library + jest-dom + jsdom | 5.1 / 16.3 / 8.0 / 31.3 | Named in the brief |
| Coverage | @vitest/coverage-v8, coverage.py | — | Measured numbers for the reports |
| API tests | pytest | 9.2 | Standard for Flask |
| E2E tests | Playwright | 1.63 | Real browser against the real stack; matches the installed Chromium |
| Accessibility tests | @axe-core/playwright | 4.x | Automated WCAG checks |
| Lint | ESLint 10 + eslint-plugin-react-hooks 7 | — | Catches hook misuse and dead code |
| Production server | gunicorn | 27.0 | Optional (`requirements-prod.txt`); verified on Linux |

## Alternatives considered

| Decision | Chosen | Alternative | Reason |
|---|---|---|---|
| Where algorithms run | Browser | Server-side | No latency per step, works offline, no server cost; the server only stores user data |
| Visualization approach | Recorded traces | Live animation | Allows step-back and scrubbing, keeps the code in sync, and is testable |
| Database access | Raw `sqlite3` | SQLAlchemy | 5 tables; explicit parameterised SQL is easier to learn and audit |
| Sessions | Signed cookie | JWT in localStorage | HttpOnly cookies cannot be read by JavaScript (XSS-resistant); no token handling code |
| Code display | Read-only code with sync highlighting | Live execution | The public Piston API is closed; the brief asks for synchronised code, not execution |
| Charts/visual library | Hand-written SVG/CSS | D3 / a chart library | Few, simple shapes; no extra dependency; full control of accessibility |
