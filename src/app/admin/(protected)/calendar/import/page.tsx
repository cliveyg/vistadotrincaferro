import Link from 'next/link';
import { listUnits, unitName } from '@/lib/calendar';
import { importCalendarAction } from './actions';

export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  imported: 'Import complete.',
  'no-file': 'Choose a CSV file.',
  'too-big': 'That file is over 1 MB.',
  errors: 'Nothing was imported. Fix these lines and upload again:',
  'unknown-unit': 'Nothing was imported. These lines name a room that does not exist:',
  expired: 'That import was not confirmed in time, so nothing was changed. Upload the file again.',
};

export default async function CalendarImport({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; detail?: string }>;
}) {
  const { msg, detail } = await searchParams;
  const units = await listUnits();

  return (
    <>
      <p><Link href="/admin/calendar">← All calendars</Link></p>
      <h1>Import prices and availability</h1>
      {msg && MESSAGES[msg] && (
        <div className="card" role="status">
          <p>{msg === 'imported' ? `${MESSAGES[msg]} ${detail} dates updated.` : MESSAGES[msg]}</p>
          {detail && msg !== 'imported' && <p className="error">{detail}</p>}
        </div>
      )}

      <form action={importCalendarAction} encType="multipart/form-data" className="card">
        <label htmlFor="file">CSV file</label>
        <input id="file" name="file" type="file" accept=".csv,text/csv" required />
        <button type="submit">Import</button>
      </form>

      <div className="card">
        <h2>Format</h2>
        <p>One line per date, with no header needed:</p>
        <pre className="small">unit,date,price,open,booked{'\n'}2,23/12/2026,450,1,0{'\n'}1,24/12/2026,,0,0{'\n'}2,25/12/2026,450,0,1</pre>
        <ul className="small">
          <li><strong>unit</strong>: room number or name (see below).</li>
          <li><strong>date</strong>: DD/MM/YYYY</li>
          <li><strong>price</strong>: whole reais from 300 to 10000, e.g. 450. Blank keeps the current price but makes the date unavailable.</li>
          <li><strong>open</strong>: 1 to open, 0 to close. Has no effect when the price is blank.</li>
          <li><strong>booked</strong>: 1 if booked outside the site, 0 if not. Optional; leave it out to ignore bookings. A booked date must have open set to 0, or the whole file is refused.</li>
        </ul>
        <p className="small">Dates with no price are unavailable. Dates not in the file are left as they are. Changing a booked date to 0 asks you to confirm first.</p>
        <p className="small">Units:</p>
        <ul className="small">
          {units.map((u, i) => (
            <li key={u.id}>{i + 1} = {unitName(u, 'en')}{u.kind === 'property' ? ' (whole property)' : ''}</li>
          ))}
        </ul>
        <p className="small muted">Whole-property rows also affect the rooms, as on the calendars. Either the whole file imports or none of it does.</p>
      </div>
    </>
  );
}
