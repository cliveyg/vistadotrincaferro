// Usage (inside the running app container):
//   docker compose exec app node scripts/import-photos.mjs
// Reads db/photo-manifest.json, a JSON array of entries:
//   { url, source_url, licence, attribution, alt_pt, alt_en, galleries: ["area-externa", "casa-tucano"] }
// url is a direct image link; source_url is the Commons file page. Licence must be CC0, CC BY or CC BY-SA.
// Downloads each image into UPLOAD_DIR and links it to the galleries listed.
// Only licences that allow commercial use with credit are accepted. Entries already imported
// (same source_url) are skipped, so the script can be re-run safely.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';

const MANIFEST = path.join(process.cwd(), 'db', 'photo-manifest.json');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
const ALLOWED_LICENCE = /^(CC0\b|CC BY(-SA)? \d(\.\d)?\b)/;

function detectExt(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return null;
}

const entries = JSON.parse(await fs.readFile(MANIFEST, 'utf8'));
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

try {
  for (const e of entries) {
    if (!ALLOWED_LICENCE.test(e.licence ?? '')) {
      throw new Error(`Licence not accepted for ${e.source_url}: "${e.licence}"`);
    }
    const seen = await client.query('SELECT 1 FROM photos WHERE source_url = $1', [e.source_url]);
    if (seen.rowCount > 0) {
      console.log(`skip (already imported): ${e.source_url}`);
      continue;
    }

    const res = await fetch(e.url, { headers: { 'User-Agent': 'vistadotrincaferro-import/1.0' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${e.url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const ext = detectExt(buf);
    if (!ext) throw new Error(`Not a JPEG, PNG or WebP image: ${e.url}`);

    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const name = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
    await fs.writeFile(path.join(UPLOAD_DIR, name), buf, { flag: 'wx' });

    const { rows } = await client.query(
      `INSERT INTO photos (src, alt_pt, alt_en, licence, attribution, source_url)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [`/media/${name}`, e.alt_pt, e.alt_en, e.licence, e.attribution, e.source_url],
    );
    await client.query(
      `INSERT INTO gallery_photos (gallery_id, photo_id, position)
       SELECT g.id, $1, 0 FROM galleries g WHERE g.slug = ANY($2::text[])
       ON CONFLICT DO NOTHING`,
      [rows[0].id, e.galleries],
    );
    console.log(`imported ${name} from ${e.source_url}`);
  }
} finally {
  await client.end();
}
