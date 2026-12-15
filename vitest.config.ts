import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { testDatabaseUrl } from './tests/support/test-database';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Creates vista_test before the suite and drops it after.
    globalSetup: ['./tests/support/test-database.ts'],
    // Tests share one database, so run files one at a time.
    fileParallelism: false,
    env: {
      DATABASE_URL: testDatabaseUrl,
      SESSION_SECRET: 'test-secret-that-is-at-least-32-characters-long',
    },
  },
});
