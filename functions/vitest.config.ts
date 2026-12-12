import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'test/**/*.test.{ts,tsx}'],
    // Integration tests share one emulator database and reset it between
    // tests, so test files run one at a time.
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 20_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts'],
      reporter: ['text', 'html'],
      // API coverage minimum (spec: Coverage).
      thresholds: { lines: 90, statements: 90, functions: 90, branches: 90 },
    },
  },
});
