import { defineConfig } from 'vitest/config';
import path from 'node:path';
import fs from 'node:fs';

// Reads KEY=VALUE pairs from .env (gitignored) so the tests use the local DB password.
function readDotEnv(file: string): Record<string, string> {
  if (!fs.existsSync(file)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*)$/.exec(line);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

const fileEnv = readDotEnv(path.resolve(__dirname, '.env'));
const password = encodeURIComponent(fileEnv.POSTGRES_PASSWORD ?? 'vista');

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Tests share one database, so run files one at a time.
    fileParallelism: false,
    env: {
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ?? `postgres://${fileEnv.POSTGRES_USER ?? 'vista'}:${password}@127.0.0.1:5432/vista_test`,
      SESSION_SECRET: 'test-secret-that-is-at-least-32-characters-long',
    },
  },
});
