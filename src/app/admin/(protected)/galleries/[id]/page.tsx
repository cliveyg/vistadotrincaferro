import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getGalleryById, getGalleryPhotoIds, listPhotos } from '@/lib/galleries';
import { listUnits, unitName } from '@/lib/calendar';
import { deleteGalleryAction, saveGalleryAction, setGalleryPhotosAction } from '../actions';

export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  saved: 'Gallery saved.',
  'photos-saved': 'Photos updated. Changes are live on the public site.',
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

  const [photos, selected, units] = await Promise.all([
    listPhotos(),
    getGalleryPhotoIds(gallery.id),
    listUnits(),
  ]);
  const inGallery = new Set(selected);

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

      <form action={setGalleryPhotosAction} className="card">
        <input type="hidden" name="galleryId" value={gallery.id} />
        <h2>Photos in this gallery</h2>
        <p className="muted">A photo can be in several galleries. Photos are shown in the order listed here.</p>
        <div className="thumb-grid">
          {photos.map((p) => (
            <label key={p.id} className="card thumb check">
              <input type="checkbox" name="photoId" value={p.id} defaultChecked={inGallery.has(p.id)} />
              <img src={p.src} alt={p.alt_en} loading="lazy" />
              <span className="muted small">{p.alt_en}</span>
            </label>
          ))}
        </div>
        {photos.length === 0 && <p className="muted">No photos yet. <Link href="/admin/photos">Upload some</Link>.</p>}
        <button type="submit">Save photos</button>
      </form>

      <form action={deleteGalleryAction} className="card">
        <input type="hidden" name="id" value={gallery.id} />
        <p className="muted">Deleting a gallery keeps its photos in the library.</p>
        <button type="submit">Delete gallery</button>
      </form>
    </>
  );
}
