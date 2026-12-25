// Production-topology test run (deployment Phase 3): the built site behind a local Netlify stand-in
// (scripts/netlify-emulator.mjs, reading the real netlify.toml and dist/_headers) and the Flask API in production
// mode under gunicorn with the signed-proxy requirement. Build first:
//   npx vite build && node scripts/netlify-postbuild.mjs --origins=http://localhost:8888
//   CI=1 npx playwright test --config playwright.prod.config.js
import { defineConfig, devices } from '@playwright/test';

const SECRET = 'local-prod-test-proxy-secret';
const DB = 'test-results/prod/vlp.sqlite3';
export default defineConfig({
  testDir: './e2e',
  testIgnore: process.env.VLP_AUDIT ? [] : [/dsa-audit/],
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:8888', trace: 'off' },
  projects: [{ name: 'production', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } } }],
  webServer: [
    {
      command: `rm -rf test-results/prod && mkdir -p test-results/prod && cd backend && VLP_ENV=production VLP_SECRET_KEY=local-prod-test-secret VLP_DATABASE=../${DB} VLP_PROXY_SIGNATURE_SECRET=${SECRET} VLP_REQUIRE_PROXY_SIGNATURE=1 .venv/bin/gunicorn wsgi:app --workers 2 --threads 4 --bind 127.0.0.1:5055`,
      url: 'http://127.0.0.1:5055/api/health',
      reuseExistingServer: false,
    },
    {
      command: `EMU_PORT=8888 EMU_API_ORIGIN=http://127.0.0.1:5055 VLP_PROXY_SIGNATURE_SECRET=${SECRET} node scripts/netlify-emulator.mjs`,
      url: 'http://localhost:8888/',
      reuseExistingServer: false,
    },
  ],
});
