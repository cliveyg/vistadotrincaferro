import Link from 'next/link';
import { listGalleries } from '@/lib/galleries';
import { listUnits, unitName } from '@/lib/calendar';
import { saveGalleryAction } from './actions';

export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  saved: 'Gallery saved.',
  deleted: 'Gallery deleted.',
  invalid: 'Check the slug (lowercase letters, numbers and dashes) and titles.',
  'slug-taken': 'Another gallery already uses that slug.',
};

export default async function AdminGalleries({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const [galleries, units] = await Promise.all([listGalleries(), listUnits()]);
  const unitLabel = (id: number | null) => {
    const u = units.find((x) => x.id === id);
    return u ? unitName(u, 'en') : 'Shared (grounds)';
  };

  return (
    <>
      <p><Link href="/admin">← Dashboard</Link></p>
      <h1>Galleries</h1>
      {msg && MESSAGES[msg] && <p className="card" role="status">{MESSAGES[msg]}</p>}

      {galleries.map((g) => (
        <Link key={g.id} href={`/admin/galleries/${g.id}`} className="card unit-card">
          <strong>{g.title_en}</strong>
          <span className="muted">{unitLabel(g.unit_id)} · /{g.slug}</span>
        </Link>
      ))}

      <form action={saveGalleryAction} className="card">
        <h2>New gallery</h2>
        <label htmlFor="slug">URL slug</label>
        <input id="slug" name="slug" type="text" pattern="[a-z0-9]+(-[a-z0-9]+)*" required placeholder="casa-tucano" />
        <label htmlFor="title_pt">Title (Português)</label>
        <input id="title_pt" name="title_pt" type="text" maxLength={200} required />
        <label htmlFor="title_en">Title (English)</label>
        <input id="title_en" name="title_en" type="text" maxLength={200} required />
        <label htmlFor="title_fr">Title (Français)</label>
        <input id="title_fr" name="title_fr" type="text" maxLength={200} required />
        <label htmlFor="title_es">Title (Español)</label>
        <input id="title_es" name="title_es" type="text" maxLength={200} required />
        <label htmlFor="unit_id">Shown on</label>
        <select id="unit_id" name="unit_id" defaultValue="">
          <option value="">Shared (grounds)</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>{unitName(u, 'en')}</option>
          ))}
        </select>
        <button type="submit">Create gallery</button>
      </form>
    </>
  );
}
