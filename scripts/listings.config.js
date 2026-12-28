import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['scripts/exportListings.test.js'], environment: 'node' },
});
