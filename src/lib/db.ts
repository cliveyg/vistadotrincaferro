import pg from 'pg';

const globalForPg = globalThis as unknown as { pool?: pg.Pool };

export const pool =
  globalForPg.pool ??
  new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

if (process.env.NODE_ENV !== 'production') globalForPg.pool = pool;
