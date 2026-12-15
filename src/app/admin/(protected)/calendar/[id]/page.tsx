import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MonthCalendar } from '@/components/MonthCalendar';
import { currentYm, getMonthCells, getUnitById, parseYm, unitName } from '@/lib/calendar';
import { setAvailabilityAction, setPriceAction } from './actions';

export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  'dates-opened': 'Dates opened.',
  'dates-closed': 'Dates closed.',
  'price-saved': 'Prices saved.',
  'invalid-dates': 'Invalid dates. Use a valid from and to date, with from on or before to (max 366 days).',
  'invalid-price': 'Invalid price or dates.',
  'property-unavailable': 'Not opened. The whole property is unavailable on these dates, so this room cannot open on them. Dates:',
};

export default async function AdminUnitCalendar({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ m?: string; msg?: string; detail?: string }>;
}) {
  const { id } = await params;
  const unit = await getUnitById(Number(id));
  if (!unit) notFound();
  const sp = await searchParams;
  const ym = parseYm(sp.m) ?? currentYm();
  const cells = await getMonthCells(unit, ym.year, ym.month);
  const monthStart = `${ym.year}-${String(ym.month).padStart(2, '0')}-01`;

  return (
    <>
      <p><Link href="/admin/calendar">← All calendars</Link></p>
      <h1>{unitName(unit, 'en')}</h1>
      {sp.msg && MESSAGES[sp.msg] && (
        sp.msg === 'property-unavailable'
          ? <p className="card error" role="alert">{MESSAGES[sp.msg]} {sp.detail}</p>
          : <p className="card" role="status">{MESSAGES[sp.msg]}</p>
      )}

      <MonthCalendar
        lang="en"
        year={ym.year}
        month={ym.month}
        cells={cells}
        hrefFor={(y, m) => `/admin/calendar/${unit.id}?m=${y}-${String(m).padStart(2, '0')}`}
        admin
      />

      <div className="card">
        <h2>Open or close dates</h2>
        <p className="muted">Closing a date blocks this calendar. Closing the whole property also blocks the rooms, and closing a room blocks the whole property.</p>
        <form action={setAvailabilityAction}>
          <input type="hidden" name="unitId" value={unit.id} />
          <label htmlFor="from-av">From</label>
          <input id="from-av" name="from" type="date" defaultValue={monthStart} required />
          <label htmlFor="to-av">To (inclusive)</label>
          <input id="to-av" name="to" type="date" defaultValue={monthStart} required />
          <button type="submit" name="open" value="0">Close dates</button>
          <button type="submit" name="open" value="1">Open dates</button>
        </form>
      </div>

      <div className="card">
        <h2>Set price per night (BRL)</h2>
        <p className="muted">A date is only bookable once it has a price. Set prices here per date range. Prices shown on the public calendar update immediately.</p>
        <form action={setPriceAction}>
          <input type="hidden" name="unitId" value={unit.id} />
          <label htmlFor="from-pr">From</label>
          <input id="from-pr" name="from" type="date" defaultValue={monthStart} required />
          <label htmlFor="to-pr">To (inclusive)</label>
          <input id="to-pr" name="to" type="date" defaultValue={monthStart} required />
          <label htmlFor="price">Price per night (R$)</label>
          <input id="price" name="price" inputMode="decimal" placeholder="350" required />
          <button type="submit">Save price</button>
        </form>
      </div>
    </>
  );
}
