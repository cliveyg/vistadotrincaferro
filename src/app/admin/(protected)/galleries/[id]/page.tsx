import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getGalleryById, getGalleryPhotoIds, getGalleryPhotos, listPhotos } from '@/lib/galleries';
import { listUnits, unitName } from '@/lib/calendar';
import {
  addPhotosToGalleryAction,
  deleteGalleryAction,
  movePhotoInGalleryAction,
  removePhotoFromGalleryAction,
  saveGalleryAction,
} from '../actions';

export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  saved: 'Gallery saved.',
  'photos-added': 'Photos added. Changes are live on the public site.',
  'photo-removed': 'Photo removed from this gallery. It is still in the photo library.',
  'order-saved': 'Order updated. Changes are live on the public site.',
  invalid: 'Check the slug (lowercase letters, numbers and dashes) and titles.',
  'slug-taken': 'Another gallery already uses that slug.',
};

export default async function AdminGalleryEdit({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const { id } = await params;
  const galleryId = Number(id);
  const gallery = Number.isInteger(galleryId) ? await getGalleryById(galleryId) : null;
  if (!gallery) notFound();
  const { msg } = await searchParams;

  const [inGallery, allPhotos, units] = await Promise.all([
    getGalleryPhotos(gallery.id),
    listPhotos(),
    listUnits(),
  ]);
  const memberIds = new Set(await getGalleryPhotoIds(gallery.id));
  const available = allPhotos.filter((p) => !memberIds.has(p.id));

  return (
    <>
      <p><Link href="/admin/galleries">← All galleries</Link></p>
      <h1>{gallery.title_en}</h1>
      {msg && MESSAGES[msg] && <p className="card" role="status">{MESSAGES[msg]}</p>}

      <form action={saveGalleryAction} className="card">
        <input type="hidden" name="id" value={gallery.id} />
        <label htmlFor="slug">URL slug</label>
        <input id="slug" name="slug" type="text" pattern="[a-z0-9]+(-[a-z0-9]+)*" required defaultValue={gallery.slug} />
        <label htmlFor="title_pt">Title (Português)</label>
        <input id="title_pt" name="title_pt" type="text" maxLength={200} required defaultValue={gallery.title_pt} />
        <label htmlFor="title_en">Title (English)</label>
        <input id="title_en" name="title_en" type="text" maxLength={200} required defaultValue={gallery.title_en} />
        <label htmlFor="title_fr">Title (Français)</label>
        <input id="title_fr" name="title_fr" type="text" maxLength={200} required defaultValue={gallery.title_fr} />
        <label htmlFor="title_es">Title (Español)</label>
        <input id="title_es" name="title_es" type="text" maxLength={200} required defaultValue={gallery.title_es} />
        <label htmlFor="unit_id">Shown on</label>
        <select id="unit_id" name="unit_id" defaultValue={gallery.unit_id ?? ''}>
          <option value="">Shared (grounds)</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>{unitName(u, 'en')}</option>
          ))}
        </select>
        <button type="submit">Save details</button>
      </form>

      <section className="card">
        <h2>Photos in this gallery, in order</h2>
        <p className="muted">Use the arrows to change the order. Removing a photo leaves it in the photo library.</p>
        {inGallery.length === 0 && <p className="muted">No photos in this gallery yet.</p>}
        <ol className="order-list">
          {inGallery.map((p, i) => (
            <li key={p.id} className="order-row">
              <img src={p.src} alt={p.alt_en} loading="lazy" />
              <span className="small">{p.alt_en}</span>
              <div className="row-actions">
                <form action={movePhotoInGalleryAction}>
                  <input type="hidden" name="galleryId" value={gallery.id} />
                  <input type="hidden" name="photoId" value={p.id} />
                  <input type="hidden" name="dir" value="up" />
                  <button type="submit" disabled={i === 0} aria-label="Move up">↑</button>
                </form>
                <form action={movePhotoInGalleryAction}>
                  <input type="hidden" name="galleryId" value={gallery.id} />
                  <input type="hidden" name="photoId" value={p.id} />
                  <input type="hidden" name="dir" value="down" />
                  <button type="submit" disabled={i === inGallery.length - 1} aria-label="Move down">↓</button>
                </form>
                <form action={removePhotoFromGalleryAction}>
                  <input type="hidden" name="galleryId" value={gallery.id} />
                  <input type="hidden" name="photoId" value={p.id} />
                  <button type="submit" className="secondary">Remove</button>
                </form>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <form action={addPhotosToGalleryAction} className="card">
        <input type="hidden" name="galleryId" value={gallery.id} />
        <h2>Add photos from the library</h2>
        {available.length === 0 && <p className="muted">Every photo is already in this gallery. <Link href="/admin/photos">Upload more</Link>.</p>}
        <div className="thumb-grid">
          {available.map((p) => (
            <label key={p.id} className="card thumb check">
              <input type="checkbox" name="photoId" value={p.id} />
              <img src={p.src} alt={p.alt_en} loading="lazy" />
              <span className="muted small">{p.alt_en}</span>
            </label>
          ))}
        </div>
        {available.length > 0 && <button type="submit">Add selected photos</button>}
      </form>

      <form action={deleteGalleryAction} className="card">
        <input type="hidden" name="id" value={gallery.id} />
        <p className="muted">Deleting a gallery keeps its photos in the library.</p>
        <button type="submit" className="secondary">Delete gallery</button>
      </form>
    </>
  );
}
