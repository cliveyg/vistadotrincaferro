import Link from 'next/link';
import { listUnits, unitName } from '@/lib/calendar';

export const dynamic = 'force-dynamic';

export default async function AdminContentIndex() {
  const units = await listUnits();
  return (
    <>
      <p><Link href="/admin">← Dashboard</Link></p>
      <h1>Page text</h1>
      <Link href="/admin/content/home" className="card unit-card">
        <strong>Home page</strong>
        <span className="muted">Heading and introduction</span>
      </Link>
      {units.map((u) => (
        <Link key={u.id} href={`/admin/content/unit-${u.id}`} className="card unit-card">
          <strong>{unitName(u, 'en')}</strong>
          <span className="muted">{u.kind === 'property' ? 'Whole property page' : 'Room page'}</span>
        </Link>
      ))}
    </>
  );
}
