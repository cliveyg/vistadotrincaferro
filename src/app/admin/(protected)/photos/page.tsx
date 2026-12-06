import Link from 'next/link';
import { listGalleries, listPhotos } from '@/lib/galleries';
import { deletePhotoAction, uploadPhotoAction } from './actions';

export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  uploaded: 'Photo uploaded.',
  deleted: 'Photo deleted.',
  'no-file': 'Choose an image file.',
  'too-big': 'That file is over 15 MB.',
  'bad-type': 'Only JPEG, PNG or WebP images are accepted.',
  'alt-required': 'Enter a description in both languages (300 characters max).',
  'in-use': 'That photo is still in a gallery. Remove it from the galleries first.',
};

export default async function AdminPhotos({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const [photos, galleries] = await Promise.all([listPhotos(), listGalleries()]);

  return (
    <>
      <p><Link href="/admin">← Dashboard</Link></p>
      <h1>Photos</h1>
      {msg && MESSAGES[msg] && <p className="card" role="status">{MESSAGES[msg]}</p>}

      <form action={uploadPhotoAction} encType="multipart/form-data" className="card">
        <h2>Upload a photo</h2>
        <label htmlFor="file">Image (JPEG, PNG or WebP, max 15 MB)</label>
        <input id="file" name="file" type="file" accept="image/jpeg,image/png,image/webp" required />
        <label htmlFor="alt_pt">Description (Português)</label>
        <input id="alt_pt" name="alt_pt" type="text" maxLength={300} required />
        <label htmlFor="alt_en">Description (English)</label>
        <input id="alt_en" name="alt_en" type="text" maxLength={300} required />
        <label htmlFor="alt_fr">Description (Français)</label>
        <input id="alt_fr" name="alt_fr" type="text" maxLength={300} />
        <label htmlFor="alt_es">Description (Español)</label>
        <input id="alt_es" name="alt_es" type="text" maxLength={300} />
        <label htmlFor="attribution">Credit or licence (optional)</label>
        <input id="attribution" name="attribution" type="text" maxLength={300} />
        <fieldset>
          <legend>Add to galleries</legend>
          {galleries.map((g) => (
            <label key={g.id} className="check">
              <input type="checkbox" name="galleryId" value={g.id} /> {g.title_en}
            </label>
          ))}
        </fieldset>
        <button type="submit">Upload</button>
      </form>

      <h2>All photos ({photos.length})</h2>
      {photos.length === 0 && <p className="muted">No photos yet.</p>}
      <div className="thumb-grid">
        {photos.map((p) => (
          <div key={p.id} className="card thumb">
            <img src={p.src} alt={p.alt_en} loading="lazy" />
            <p className="muted small">{p.alt_en}</p>
            {p.attribution && <p className="muted small">{p.attribution}</p>}
            {p.gallery_count > 0 ? (
              <p className="muted small">In {p.gallery_count} {p.gallery_count === 1 ? 'gallery' : 'galleries'}. Remove it from them to delete.</p>
            ) : (
              <form action={deletePhotoAction}>
                <input type="hidden" name="id" value={p.id} />
                <button type="submit">Delete</button>
              </form>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
