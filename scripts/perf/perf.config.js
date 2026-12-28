import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['scripts/perf/*.test.js'], environment: 'node' } });
