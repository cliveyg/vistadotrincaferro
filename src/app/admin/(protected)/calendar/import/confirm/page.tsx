import Link from 'next/link';
import { listUnits, unitName } from '@/lib/calendar';
import { loadPendingImport, prepareImport } from '@/lib/calendarImport';
import { confirmCalendarImportAction } from '../actions';

export const dynamic = 'force-dynamic';

export default async function ConfirmCalendarImport({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const text = token ? await loadPendingImport(token) : null;
  const prepared = text === null ? null : await prepareImport(text);

  if (!token || !prepared) {
    return (
      <>
        <p><Link href="/admin/calendar/import">← Import</Link></p>
        <h1>Import expired</h1>
        <p className="card error" role="alert">This import is no longer waiting for confirmation. Upload the file again.</p>
      </>
    );
  }

  const units = await listUnits();
  // Group the freed dates by unit so each room or the property is listed once.
  const byUnit = new Map<number, string[]>();
  for (const c of prepared.clears) {
    byUnit.set(c.unitId, [...(byUnit.get(c.unitId) ?? []), c.day]);
  }

  return (
    <>
      <p><Link href="/admin/calendar/import">← Import</Link></p>
      <h1>Confirm freeing booked dates</h1>
      <div className="card error" role="alert">
        <p>
          This file marks these booked dates as not booked. Continuing frees them, so guests can book them.
          Cancel to leave everything as it is.
        </p>
        <ul>
          {[...byUnit.entries()].map(([unitId, days]) => {
            const unit = units.find((u) => u.id === unitId);
            return (
              <li key={unitId}>
                <strong>{unit ? unitName(unit, 'en') : `Unit ${unitId}`}</strong>: {days.join(', ')}
              </li>
            );
          })}
        </ul>
      </div>

      <form action={confirmCalendarImportAction} className="card">
        <input type="hidden" name="token" value={token} />
        <button type="submit">Continue and free these dates</button>{' '}
        <Link href="/admin/calendar/import">Cancel</Link>
      </form>
    </>
  );
}
