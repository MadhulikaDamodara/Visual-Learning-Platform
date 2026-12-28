// Separate configuration for the DSA execution audit (heavy; not part of the normal test run).
import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config.js';

export default mergeConfig(base, defineConfig({
  test: { include: ['src/audit/**/*.audit.{js,jsx}'], testTimeout: 1_800_000, hookTimeout: 600_000 },
}));
