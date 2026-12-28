import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pyodide from './scripts/vite-plugin-pyodide.mjs';

const API_TARGET = process.env.VLP_API_URL || 'http://127.0.0.1:5000';

export default defineConfig({
  // pyodide(): self-hosted Python runtime + the sandboxed runner's security headers (Phase 2).
  plugins: [react(), pyodide()],
  server: {
    // Forward API calls to the Flask backend during development.
    proxy: { '/api': { target: API_TARGET, changeOrigin: false } },
  },
  preview: {
    proxy: { '/api': { target: API_TARGET, changeOrigin: false } },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}', 'scripts/py.test.js', 'scripts/netlify-api-target.test.js'],
    restoreMocks: true,
  },
});
