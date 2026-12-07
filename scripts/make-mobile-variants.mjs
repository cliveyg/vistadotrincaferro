// Usage (inside the running app container):
//   docker compose exec app node scripts/make-mobile-variants.mjs
// Creates the phone-sized copy for photos uploaded before src_mobile existed. Safe to re-run.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import sharp from 'sharp';

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const { rows } = await client.query(
    "SELECT id, src FROM photos WHERE src_mobile IS NULL AND src LIKE '/media/%'",
  );
  for (const r of rows) {
    const input = path.join(UPLOAD_DIR, r.src.slice('/media/'.length));
    const name = `${crypto.randomBytes(16).toString('hex')}-m.jpg`;
    await sharp(input, { limitInputPixels: 80_000_000 })
      .rotate()
      .resize({ width: 1080, height: 1080, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 80, mozjpeg: true })
      .toFile(path.join(UPLOAD_DIR, name));
    await client.query('UPDATE photos SET src_mobile = $1 WHERE id = $2', [`/media/${name}`, r.id]);
    console.log(`photo ${r.id}: /media/${name}`);
  }
  console.log(`done: ${rows.length} photo(s)`);
} finally {
  await client.end();
}
