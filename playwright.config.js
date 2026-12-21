// End-to-end tests: real browser + real Flask API + built frontend.
// Run:  npm run build && npm run e2e
// The backend virtualenv must exist (see README). Override its python with VLP_PYTHON.
import { defineConfig, devices } from '@playwright/test';

const PY = process.env.VLP_PYTHON || 'backend/.venv/bin/python';
const DB = process.env.VLP_E2E_DB || 'test-results/e2e.sqlite3';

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
      command: `rm -f ${DB} ${DB}-wal ${DB}-shm; VLP_SECRET_KEY=e2e-secret VLP_DATABASE=${DB} ${PY} backend/run.py`,
      url: 'http://127.0.0.1:5000/api/health',
      reuseExistingServer: !process.env.CI,
    },
    { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
  ],
});
