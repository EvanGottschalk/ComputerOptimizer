import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@config': path.resolve(import.meta.dirname, 'config'),
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    // `npm run test:coverage`. The safety core must stay at 100% (Plan 1, Phase 2).
    coverage: {
      provider: 'v8',
      include: ['src/server/**/*.ts', 'src/lib/**/*.ts'],
      thresholds: {
        'src/server/safety/**': { lines: 100, branches: 100, functions: 100, statements: 100 },
      },
    },
  },
});
