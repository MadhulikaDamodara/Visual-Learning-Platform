// End-to-end tests: real browser + real Flask API + built frontend.
// Run:  npm run build && npm run e2e
// The backend virtualenv must exist (see README). Override its python with VLP_PYTHON.
// Works on Windows, macOS and Linux: the API is started by scripts/py.mjs (no shell commands).
import { defineConfig, devices } from '@playwright/test';


export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', trace: 'off' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } } },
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
