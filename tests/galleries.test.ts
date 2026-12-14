import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { pool } from '@/lib/db';
import { getUnitByPath } from '@/lib/calendar';
import {
  SLUG_RE,
  addPhotoToGalleries,
  countPhotoGalleries,
  moveId,
  deletePhoto,
  detectImageType,
  getGalleriesForUnit,
  getGalleryPhotoIds,
  getPhotoById,
  getUnitLeadGallery,
  insertPhoto,
  removeUpload,
  saveGallery,
  setGalleryPhotos,
  updatePhotoAlt,
  writeUpload,
  writeUploadVariants,
} from '@/lib/galleries';

// Test rows use a 'test-' prefix so the seeded galleries and placeholder photos are left alone.
beforeEach(async () => {
  await pool.query("DELETE FROM galleries WHERE slug LIKE 'test-%'");
  await pool.query("DELETE FROM photos WHERE src LIKE '/media/test-%' OR src LIKE '/test-%'");
});

const photo = (n: number) => insertPhoto({ src: `/test-${n}.jpg`, alt_pt: `Foto ${n}`, alt_en: `Photo ${n}` });

describe('galleries and photos', () => {
  it('one photo can sit in several galleries and shows in each', async () => {
    const shared = await photo(1);
    const a = await saveGallery({ slug: 'test-a', unit_id: null, title_pt: 'A', title_en: 'A', title_fr: 'A', title_es: 'A' });
    const b = await saveGallery({ slug: 'test-b', unit_id: null, title_pt: 'B', title_en: 'B', title_fr: 'B', title_es: 'B' });
    await addPhotoToGalleries(shared, [a, b]);
    expect(await getGalleryPhotoIds(a)).toEqual([shared]);
    expect(await getGalleryPhotoIds(b)).toEqual([shared]);
  });

  it('setGalleryPhotos replaces membership and keeps the given order', async () => {
    const [p1, p2, p3] = [await photo(1), await photo(2), await photo(3)];
    const g = await saveGallery({ slug: 'test-order', unit_id: null, title_pt: 'G', title_en: 'G', title_fr: 'G', title_es: 'G' });
    await setGalleryPhotos(g, [p3, p1, p3]);
    expect(await getGalleryPhotoIds(g)).toEqual(expect.arrayContaining([p1, p3]));
    expect(await getGalleryPhotoIds(g)).not.toContain(p2);
    const { rows } = await pool.query(
      'SELECT photo_id FROM gallery_photos WHERE gallery_id = $1 ORDER BY position',
      [g],
    );
    expect(rows.map((r) => r.photo_id)).toEqual([p3, p1]);
  });

  it('updatePhotoAlt changes all four descriptions and leaves the files alone', async () => {
    const p = await photo(5);
    await updatePhotoAlt(p, { alt_pt: 'Novo PT', alt_en: 'New EN', alt_fr: 'Nouveau FR', alt_es: 'Nuevo ES' });
    const saved = await getPhotoById(p);
    expect(saved).toMatchObject({ src: '/test-5.jpg', alt_pt: 'Novo PT', alt_en: 'New EN', alt_fr: 'Nouveau FR', alt_es: 'Nuevo ES' });
    expect(await getPhotoById(-1)).toBeNull();
  });

  it('deleting a photo removes it from every gallery', async () => {
    const p = await photo(4);
    const g = await saveGallery({ slug: 'test-del', unit_id: null, title_pt: 'G', title_en: 'G', title_fr: 'G', title_es: 'G' });
    await addPhotoToGalleries(p, [g]);
    expect(await deletePhoto(p)).toEqual(['/test-4.jpg']);
    expect(await getGalleryPhotoIds(g)).toEqual([]);
  });

  it('lists a unit\'s galleries, and shared galleries when unit is null', async () => {
    const room = await getUnitByPath('chales/beija-flor');
    const own = await getGalleriesForUnit(room!.id);
    expect(own.map((g) => g.slug)).toContain('beija-flor');
    const shared = await getGalleriesForUnit(null);
    expect(shared.map((g) => g.slug)).toContain('area-externa');
    expect(shared.every((g) => g.unit_id === null)).toBe(true);
  });

  it('a room\'s lead photo is the top-priority photo of its first gallery', async () => {
    const room = await getUnitByPath('chales/beija-flor');
    const g = await saveGallery({ slug: 'test-lead', unit_id: room!.id, title_pt: 'G', title_en: 'G', title_fr: 'G', title_es: 'G' });
    await pool.query('UPDATE galleries SET sort_order = -1 WHERE id = $1', [g]);
    expect(await getUnitLeadGallery(room!.id)).toEqual({ gallery: expect.objectContaining({ id: g }), photo: null });
    const [p1, p2] = [await photo(1), await photo(2)];
    await setGalleryPhotos(g, [p2, p1]);
    expect((await getUnitLeadGallery(room!.id))?.photo?.id).toBe(p2);
    expect(await getUnitLeadGallery(-1)).toBeNull();
  });

  it('accepts only lowercase URL slugs', () => {
    expect(SLUG_RE.test('casa-tucano')).toBe(true);
    expect(SLUG_RE.test('Casa Tucano')).toBe(false);
    expect(SLUG_RE.test('../etc')).toBe(false);
  });
});

describe('uploads', () => {
  it('detects JPEG, PNG and WebP by content and rejects other files', () => {
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))?.ext).toBe('jpg');
    expect(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.ext).toBe('png');
    expect(detectImageType(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'binary'))?.ext).toBe('webp');
    expect(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
  });

  it('writes an uploaded file under a random name and removes it again', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vista-upload-'));
    const buf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    const src = await writeUpload(buf, { ext: 'jpg', mime: 'image/jpeg' }, dir);
    expect(src).toMatch(/^\/media\/[a-f0-9]{32}\.jpg$/);
    expect(await fs.readFile(path.join(dir, src.slice(7)))).toEqual(buf);
    await removeUpload(src, dir);
    await expect(fs.access(path.join(dir, src.slice(7)))).rejects.toThrow();
    await fs.rm(dir, { recursive: true, force: true });
  });
});

describe('gallery ordering and removal', () => {
  it('moveId swaps with a neighbour and stops at the ends', () => {
    expect(moveId([1, 2, 3], 2, 'up')).toEqual([2, 1, 3]);
    expect(moveId([1, 2, 3], 2, 'down')).toEqual([1, 3, 2]);
    expect(moveId([1, 2, 3], 1, 'up')).toEqual([1, 2, 3]);
    expect(moveId([1, 2, 3], 3, 'down')).toEqual([1, 2, 3]);
    expect(moveId([1, 2, 3], 9, 'up')).toEqual([1, 2, 3]);
  });

  it('counts how many galleries a photo is in', async () => {
    const p = await photo(5);
    expect(await countPhotoGalleries(p)).toBe(0);
    const g = await saveGallery({ slug: 'test-count', unit_id: null, title_pt: 'G', title_en: 'G', title_fr: 'G', title_es: 'G' });
    await addPhotoToGalleries(p, [g]);
    expect(await countPhotoGalleries(p)).toBe(1);
  });
});

describe('upload variants', () => {
  it('keeps the desktop file unchanged and stores a phone copy at most 1080px wide', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vista-variants-'));
    const input = await sharp({ create: { width: 4320, height: 3240, channels: 3, background: '#3f7d5c' } }).jpeg().toBuffer();
    const { src, src_mobile } = await writeUploadVariants(input, { ext: 'jpg', mime: 'image/jpeg' }, dir);
    expect(src_mobile).toMatch(/^\/media\/[a-f0-9]{32}-m\.jpg$/);
    expect(src.replace(/\.jpg$/, '-m.jpg')).toBe(src_mobile);
    expect(await fs.readFile(path.join(dir, src.slice(7)))).toEqual(input);
    const mobile = await sharp(path.join(dir, src_mobile.slice(7))).metadata();
    expect(mobile.width).toBe(1080);
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('removes both copies when a photo is deleted', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vista-variants-'));
    const input = await sharp({ create: { width: 200, height: 100, channels: 3, background: '#fff' } }).jpeg().toBuffer();
    const { src, src_mobile } = await writeUploadVariants(input, { ext: 'jpg', mime: 'image/jpeg' }, dir);
    const id = await insertPhoto({ src, src_mobile, alt_pt: 'a', alt_en: 'a' });
    const files = await deletePhoto(id);
    expect(files).toEqual([src, src_mobile]);
    for (const f of files) await removeUpload(f, dir);
    expect((await fs.readdir(dir))).toEqual([]);
    await fs.rm(dir, { recursive: true, force: true });
  });
});
