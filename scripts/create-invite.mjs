// Usage: npm run invite -- <email> [name]
// Creates (or reuses) a staff account and prints a one-time setup link valid for 48 hours.
import crypto from 'node:crypto';
import pg from 'pg';

const [email, ...nameParts] = process.argv.slice(2);
if (!email) {
  console.error('Usage: npm run invite -- <email> [name]');
  process.exit(1);
}
const name = nameParts.join(' ') || email;
const baseUrl = process.env.PUBLIC_BASE_URL || 'https://vistadotrincaferro.com';

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const { rows } = await client.query(
    `INSERT INTO staff_users (email, name) VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [email.toLowerCase(), name],
  );
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await client.query(
    `INSERT INTO staff_invites (user_id, token_hash, expires_at)
     VALUES ($1, $2, now() + interval '48 hours')`,
    [rows[0].id, tokenHash],
  );
  console.log(`Setup link (valid 48 hours, single use):\n${baseUrl}/admin/setup/${token}`);
} finally {
  await client.end();
}
