import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// A time zone west of UTC, so a date parsed as UTC midnight would show the day before.
process.env.TZ = 'America/Los_Angeles';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'test/**/*.test.{ts,tsx}'],
  },
});
