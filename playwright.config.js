// End-to-end tests: real browser + real Flask API + built frontend.
// Run:  npm run build && npm run e2e
// The backend virtualenv must exist (see README). Override its python with VLP_PYTHON.
// Works on Windows, macOS and Linux: the API is started by scripts/py.mjs (no shell commands).
import { defineConfig, devices } from '@playwright/test';

// Phase 2 browser matrix for Python execution. Chromium ("desktop") always runs everything.
// Other browsers run the Python execution spec only, and only when asked, because they must be
// installed first:  npx playwright install firefox webkit msedge
//   PowerShell: $env:VLP_BROWSERS="firefox,webkit,msedge"; npx playwright test e2e/python-execution.spec.js
//   bash:       VLP_BROWSERS=firefox,webkit,msedge npx playwright test e2e/python-execution.spec.js
const EXTRA_BROWSERS = {
  firefox: { ...devices['Desktop Firefox'] },
  webkit: { ...devices['Desktop Safari'] },          // WebKit engine (Safari's), not Safari itself
  msedge: { ...devices['Desktop Edge'], channel: 'msedge' },
};
const extraProjects = (process.env.VLP_BROWSERS || '').split(',').map((b) => b.trim()).filter(Boolean).map((name) => {
  if (!EXTRA_BROWSERS[name]) throw new Error(`Unknown browser "${name}" in VLP_BROWSERS (use ${Object.keys(EXTRA_BROWSERS).join(', ')})`);
  return { name, use: { ...EXTRA_BROWSERS[name], viewport: { width: 1366, height: 900 } }, testMatch: /python-execution\.spec\.js/ };
});


export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', trace: 'off' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } } },
    ...extraProjects,
  ],
  webServer: [
    {
      // Deletes test-results/e2e.sqlite3 (or $VLP_E2E_DB), then starts Flask on it.
      command: 'node scripts/py.mjs e2e-server',
      url: 'http://127.0.0.1:5000/api/health',
      reuseExistingServer: !process.env.CI,
    },
    { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
  ],
});
