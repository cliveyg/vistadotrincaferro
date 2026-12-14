import Link from 'next/link';
import { listUnits, unitName } from '@/lib/calendar';

export const dynamic = 'force-dynamic';

export default async function AdminCalendarIndex() {
  const units = await listUnits();
  return (
    <>
      <p><Link href="/admin">← Dashboard</Link></p>
      <h1>Calendars</h1>
      <p><Link href="/admin/calendar/import">Import prices from CSV</Link></p>
      {units.map((u) => (
        <Link key={u.id} href={`/admin/calendar/${u.id}`} className="card unit-card">
          <strong>{unitName(u, 'en')}</strong>
          <span className="muted">{u.kind === 'property' ? 'Whole property' : 'Room'}</span>
        </Link>
      ))}
    </>
  );
}
