import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

// Vitest global setup. Creates a fresh test database before the suite, applies db/*.sql in the same
// order Postgres uses on first start, and drops the database afterwards.
// Only this fixed database name is ever dropped.

const TEST_DB = 'vista_test';
const root = path.resolve(__dirname, '..', '..');

function readDotEnv(file: string): Record<string, string> {
  if (!fs.existsSync(file)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*)$/.exec(line);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

const fileEnv = readDotEnv(path.join(root, '.env'));
const password = encodeURIComponent(fileEnv.POSTGRES_PASSWORD ?? 'vista');
const user = fileEnv.POSTGRES_USER ?? 'vista';
const serverUrl = `postgres://${user}:${password}@127.0.0.1:5432`;

/** Connection string for the test database. Used as DATABASE_URL by the tests. */
export const testDatabaseUrl = `${serverUrl}/${TEST_DB}`;

function sqlFiles(): string[] {
  const dir = path.join(root, 'db');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => path.join(dir, f));
}

export default async function setup() {
  const admin = new pg.Client({ connectionString: `${serverUrl}/postgres` });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS ${TEST_DB} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${TEST_DB}`);
  } finally {
    await admin.end();
  }

  const db = new pg.Client({ connectionString: testDatabaseUrl });
  await db.connect();
  try {
    for (const file of sqlFiles()) {
      await db.query(fs.readFileSync(file, 'utf8'));
    }
  } finally {
    await db.end();
  }

  return async () => {
    const drop = new pg.Client({ connectionString: `${serverUrl}/postgres` });
    await drop.connect();
    try {
      await drop.query(`DROP DATABASE IF EXISTS ${TEST_DB} WITH (FORCE)`);
    } finally {
      await drop.end();
    }
  };
}
