import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pool } from './db';
import type { Lang } from '@/i18n';

export type Gallery = {
  id: number;
  slug: string;
  unit_id: number | null;
  title_pt: string;
  title_en: string;
  title_fr: string;
  title_es: string;
};

export type Photo = {
  id: number;
  src: string;
  /** Phone-sized copy (about 1080px). Null for photos uploaded before variants existed. */
  src_mobile: string | null;
  alt_pt: string;
  alt_en: string;
  alt_fr: string;
  alt_es: string;
  width: number | null;
  height: number | null;
  licence: string | null;
  attribution: string | null;
  source_url: string | null;
};

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const MEDIA_NAME_RE = /^[a-f0-9]{32}(-m)?\.(jpg|png|webp)$/;

export const SLIDESHOW_SLUG = 'slideshow';

export const defaultUploadDir = () => process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');

export const galleryTitle = (g: Gallery, lang: Lang) => g[`title_${lang}`];

// Falls back to English when a description has not been written in the visitor's language.
export const photoAlt = (p: Photo, lang: Lang) => p[`alt_${lang}`] || p.alt_en;

const GALLERY_COLS = 'id, slug, unit_id, title_pt, title_en, title_fr, title_es';
const PHOTO_COLS = 'id, src, src_mobile, alt_pt, alt_en, alt_fr, alt_es, width, height, licence, attribution, source_url';

export async function listGalleries(): Promise<Gallery[]> {
  const { rows } = await pool.query<Gallery>(`SELECT ${GALLERY_COLS} FROM galleries ORDER BY sort_order, id`);
  return rows;
}

export async function getGalleryBySlug(slug: string): Promise<Gallery | null> {
  const { rows } = await pool.query<Gallery>(`SELECT ${GALLERY_COLS} FROM galleries WHERE slug = $1`, [slug]);
  return rows[0] ?? null;
}

export async function getGalleryById(id: number): Promise<Gallery | null> {
  const { rows } = await pool.query<Gallery>(`SELECT ${GALLERY_COLS} FROM galleries WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/** Galleries for one unit, or the shared areas when unitId is null. */
export async function getGalleriesForUnit(unitId: number | null): Promise<Gallery[]> {
  const { rows } = await pool.query<Gallery>(
    `SELECT ${GALLERY_COLS} FROM galleries WHERE unit_id IS NOT DISTINCT FROM $1 ORDER BY sort_order, id`,
    [unitId],
  );
  return rows;
}

export async function getGalleryPhotos(galleryId: number): Promise<Photo[]> {
  const { rows } = await pool.query<Photo>(
    `SELECT p.${PHOTO_COLS.split(', ').join(', p.')} FROM gallery_photos gp
       JOIN photos p ON p.id = gp.photo_id
      WHERE gp.gallery_id = $1
      ORDER BY gp.position, p.id`,
    [galleryId],
  );
  return rows;
}

/** A unit's first gallery and its highest-priority photo (position 0), or null if the unit has no gallery. */
export async function getUnitLeadGallery(unitId: number): Promise<{ gallery: Gallery; photo: Photo | null } | null> {
  const [gallery] = await getGalleriesForUnit(unitId);
  if (!gallery) return null;
  const [photo] = await getGalleryPhotos(gallery.id);
  return { gallery, photo: photo ?? null };
}

export async function getGalleryPhotoIds(galleryId: number): Promise<number[]> {
  const { rows } = await pool.query<{ photo_id: number }>(
    'SELECT photo_id FROM gallery_photos WHERE gallery_id = $1 ORDER BY position, photo_id',
    [galleryId],
  );
  return rows.map((r) => r.photo_id);
}

export async function listPhotos(): Promise<(Photo & { gallery_count: number })[]> {
  const { rows } = await pool.query(
    `SELECT ${PHOTO_COLS},
       (SELECT count(*)::int FROM gallery_photos gp WHERE gp.photo_id = photos.id) AS gallery_count
     FROM photos ORDER BY id DESC`,
  );
  return rows;
}

export async function getPhotoById(id: number): Promise<Photo | null> {
  const { rows } = await pool.query<Photo>(`SELECT ${PHOTO_COLS} FROM photos WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function updatePhotoAlt(id: number, p: { alt_pt: string; alt_en: string; alt_fr: string; alt_es: string }) {
  await pool.query(
    'UPDATE photos SET alt_pt = $2, alt_en = $3, alt_fr = $4, alt_es = $5 WHERE id = $1',
    [id, p.alt_pt, p.alt_en, p.alt_fr, p.alt_es],
  );
}

export async function countPhotoGalleries(photoId: number): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM gallery_photos WHERE photo_id = $1',
    [photoId],
  );
  return rows[0].n;
}

/** Moves one id up or down the list. Returns the list unchanged at either end or if id is absent. */
export function moveId(ids: number[], id: number, dir: 'up' | 'down'): number[] {
  const i = ids.indexOf(id);
  const j = dir === 'up' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return ids;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export async function saveGallery(input: {
  id?: number;
  slug: string;
  unit_id: number | null;
  title_pt: string;
  title_en: string;
  title_fr: string;
  title_es: string;
}): Promise<number> {
  const values = [input.slug, input.unit_id, input.title_pt, input.title_en, input.title_fr, input.title_es];
  if (input.id) {
    const { rows } = await pool.query<{ id: number }>(
      `UPDATE galleries SET slug = $1, unit_id = $2, title_pt = $3, title_en = $4, title_fr = $5, title_es = $6
       WHERE id = $7 RETURNING id`,
      [...values, input.id],
    );
    return rows[0].id;
  }
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO galleries (slug, unit_id, title_pt, title_en, title_fr, title_es)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    values,
  );
  return rows[0].id;
}

export async function deleteGallery(id: number) {
  await pool.query('DELETE FROM galleries WHERE id = $1', [id]);
}

/** Replaces a gallery's photos. Position follows the order of photoIds. */
export async function setGalleryPhotos(galleryId: number, photoIds: number[]) {
  const unique = [...new Set(photoIds)];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM gallery_photos WHERE gallery_id = $1', [galleryId]);
    if (unique.length > 0) {
      await client.query(
        `INSERT INTO gallery_photos (gallery_id, photo_id, position)
         SELECT $1, p, ord - 1 FROM unnest($2::int[]) WITH ORDINALITY AS t(p, ord)`,
        [galleryId, unique],
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function insertPhoto(p: {
  src: string;
  src_mobile?: string | null;
  alt_pt: string;
  alt_en: string;
  alt_fr?: string;
  alt_es?: string;
  licence?: string | null;
  attribution?: string | null;
  source_url?: string | null;
}): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO photos (src, src_mobile, alt_pt, alt_en, alt_fr, alt_es, licence, attribution, source_url)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [p.src, p.src_mobile ?? null, p.alt_pt, p.alt_en, p.alt_fr ?? '', p.alt_es ?? '', p.licence ?? null, p.attribution ?? null, p.source_url ?? null],
  );
  return rows[0].id;
}

export async function addPhotoToGalleries(photoId: number, galleryIds: number[]) {
  if (galleryIds.length === 0) return;
  await pool.query(
    `INSERT INTO gallery_photos (gallery_id, photo_id, position)
     SELECT g, $1, 0 FROM unnest($2::int[]) AS g
     ON CONFLICT DO NOTHING`,
    [photoId, galleryIds],
  );
}

/** Deletes the photo row (removing it from every gallery) and returns its files for cleanup. */
export async function deletePhoto(id: number): Promise<string[]> {
  const { rows } = await pool.query<{ src: string; src_mobile: string | null }>(
    'DELETE FROM photos WHERE id = $1 RETURNING src, src_mobile',
    [id],
  );
  const r = rows[0];
  return r ? [r.src, r.src_mobile].filter((x): x is string => !!x) : [];
}

export type ImageType = { ext: 'jpg' | 'png' | 'webp'; mime: string };

/** Checks the file's magic bytes, not the client-supplied type. SVG is deliberately not accepted. */
export function detectImageType(buf: Buffer): ImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

export async function writeUpload(buf: Buffer, type: ImageType, dir = defaultUploadDir()): Promise<string> {
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomBytes(16).toString('hex')}.${type.ext}`;
  await fs.writeFile(path.join(dir, name), buf, { flag: 'wx' });
  return `/media/${name}`;
}

export async function removeUpload(src: string, dir = defaultUploadDir()) {
  if (!src.startsWith('/media/')) return;
  const name = src.slice('/media/'.length);
  if (!MEDIA_NAME_RE.test(name)) return;
  await fs.rm(path.join(dir, name), { force: true });
}

/**
 * Stores the upload unchanged for desktop, and a phone-sized JPEG (max 1080px, rotated to match
 * EXIF orientation) for small screens.
 */
export async function writeUploadVariants(
  buf: Buffer,
  type: ImageType,
  dir = defaultUploadDir(),
): Promise<{ src: string; src_mobile: string }> {
  const sharp = (await import('sharp')).default;
  const mobile = await sharp(buf, { limitInputPixels: 80_000_000 })
    .rotate()
    .resize({ width: 1080, height: 1080, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();

  await fs.mkdir(dir, { recursive: true });
  const base = crypto.randomBytes(16).toString('hex');
  await fs.writeFile(path.join(dir, `${base}.${type.ext}`), buf, { flag: 'wx' });
  await fs.writeFile(path.join(dir, `${base}-m.jpg`), mobile, { flag: 'wx' });
  return { src: `/media/${base}.${type.ext}`, src_mobile: `/media/${base}-m.jpg` };
}
