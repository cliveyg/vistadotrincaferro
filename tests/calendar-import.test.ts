import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '@/lib/db';
import { externalBookingsToClear, getMonthCells, getUnitByPath, upsertCalendarRows } from '@/lib/calendar';
import { prepareImport } from '@/lib/calendarImport';
import { parseCalendarCsv, priceToCents } from '@/lib/calendarCsv';
import { fmtMoney } from '@/i18n';

beforeEach(async () => {
  await pool.query('TRUNCATE bookings, calendar_days, page_content, staff_invites, staff_users RESTART IDENTITY CASCADE');
  await pool.query("UPDATE units SET base_price_cents = 35000 WHERE kind = 'room'");
});

describe('calendar CSV parsing', () => {
  it('reads rows in DD/MM/YYYY and skips a header', () => {
    const { rows, errors } = parseCalendarCsv('unit,date,price,open\n2,23/12/2026,450,1\n');
    expect(errors).toEqual([]);
    expect(rows).toEqual([{ line: 2, unitKey: '2', day: '2026-12-23', price: '450', open: true, booked: false }]);
  });

  it('reads an optional booked column and treats a 4-column row as not booked', () => {
    const { rows, errors } = parseCalendarCsv('unit,date,price,open,booked\n2,23/12/2026,450,0,1\n2,24/12/2026,450,1\n2,25/12/2026,450,1,2\n');
    expect(errors.map((e) => e.line)).toEqual([4]);
    expect(rows.map((r) => [r.line, r.booked])).toEqual([[2, true], [3, false]]);
  });

  it('refuses a row marked both booked and open, and reports its line', () => {
    const { rows, errors } = parseCalendarCsv('unit,date,price,open,booked\n2,23/12/2026,450,1,1\n2,24/12/2026,450,0,1\n');
    expect(errors).toEqual([{ line: 2, message: 'A booked date must have open set to 0' }]);
    expect(rows.map((r) => r.line)).toEqual([3]);
  });

  it('always skips the first line as a header, whatever it contains', () => {
    const { rows, errors } = parseCalendarCsv('Unidade,Data,Preço,Aberto\n2,23/12/2026,450,1\n');
    expect(errors).toEqual([]);
    expect(rows.map((r) => r.line)).toEqual([2]);
  });

  it('reports bad dates, bad open flags, and wrong column counts with line numbers', () => {
    const { rows, errors } = parseCalendarCsv('unit,date,price,open\n2,31/02/2026,450,1\n2,23/12/2026,450,yes\n2,23/12/2026,450\n');
    expect(rows).toEqual([]);
    expect(errors.map((e) => e.line)).toEqual([2, 3, 4]);
  });

  it('rejects decimal, comma-decimal, and out-of-range prices', () => {
    const { rows, errors } = parseCalendarCsv('unit,date,price,open\n2,23/12/2026,450.50,1\n2,23/12/2026,450,50,1\n2,23/12/2026,299,1\n2,23/12/2026,10001,1\n2,23/12/2026,300,1\n2,23/12/2026,10000,1\n');
    expect(errors.map((e) => e.line)).toEqual([2, 3, 4, 5]);
    expect(rows.map((r) => r.line)).toEqual([6, 7]);
  });

  it('stores whole reais as cents and accepts a blank price', () => {
    expect(priceToCents('450')).toBe(45000);
    const { rows } = parseCalendarCsv('unit,date,price,open\n1,24/12/2026,,0');
    expect(rows[0].price).toBe('');
    expect(rows[0].open).toBe(false);
  });

  it('closes a date whose price is blank, even when the open flag is 1', () => {
    const { rows } = parseCalendarCsv('unit,date,price,open\n1,24/12/2026,,1\n1,25/12/2026,400,1');
    expect(rows.map((r) => r.open)).toEqual([false, true]);
  });
});

describe('currency display', () => {
  it('displays BRL with two decimal places', () => {
    expect(fmtMoney(45000, 'pt')).toMatch(/450,00/);
    expect(fmtMoney(45050, 'en')).toMatch(/450\.50/);
  });
});

describe('bulk calendar upsert', () => {
  it('sets price and open state together, and keeps the price when none is given', async () => {
    const room = (await getUnitByPath('casa-tucano'))!;
    await upsertCalendarRows([{ unitId: room.id, day: '2027-03-01', open: true, priceCents: 45000, booked: false }]);
    await upsertCalendarRows([{ unitId: room.id, day: '2027-03-01', open: false, priceCents: null, booked: false }]);
    const cell = (await getMonthCells(room, 2027, 3))[0];
    expect(cell.available).toBe(false);
    expect(cell.priceCents).toBe(45000);
  });

  it('a closed whole-property row closes the rooms too', async () => {
    const property = (await getUnitByPath('vistadotrincaferro'))!;
    const room = (await getUnitByPath('chales/beija-flor'))!;
    await upsertCalendarRows([{ unitId: property.id, day: '2027-04-02', open: false, priceCents: null, booked: false }]);
    expect((await getMonthCells(room, 2027, 4))[1].available).toBe(false);
  });

  it('a booked day blocks the property and shows as booked, and re-importing does not duplicate it', async () => {
    const property = (await getUnitByPath('vistadotrincaferro'))!;
    const room = (await getUnitByPath('chales/beija-flor'))!;
    const booked = { unitId: room.id, day: '2027-05-05', open: true, priceCents: 35000, booked: true };
    await upsertCalendarRows([booked]);
    await upsertCalendarRows([booked]);
    expect((await getMonthCells(property, 2027, 5))[4]).toMatchObject({ available: false, status: 'booked' });
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM bookings WHERE source = 'external'");
    expect(rows[0].n).toBe(1);
  });

  it('a closed day that is also booked shows as booked', async () => {
    const room = (await getUnitByPath('casa-tucano'))!;
    await upsertCalendarRows([{ unitId: room.id, day: '2027-05-06', open: false, priceCents: 35000, booked: true }]);
    expect((await getMonthCells(room, 2027, 5))[5].status).toBe('booked');
  });

  it('unbooking frees only external bookings, and lists them before the import is applied', async () => {
    const room = (await getUnitByPath('casa-tucano'))!;
    await upsertCalendarRows([{ unitId: room.id, day: '2027-06-10', open: true, priceCents: 35000, booked: true }]);
    await pool.query(
      "INSERT INTO bookings (unit_id, check_in, check_out, status, source) VALUES ($1, '2027-06-11', '2027-06-12', 'confirmed', 'direct')",
      [room.id],
    );
    const unbook = [
      { unitId: room.id, day: '2027-06-10', open: true, priceCents: 35000, booked: false },
      { unitId: room.id, day: '2027-06-11', open: true, priceCents: 35000, booked: false },
    ];
    expect(await externalBookingsToClear(unbook)).toEqual([{ unitId: room.id, day: '2027-06-10' }]);
    await upsertCalendarRows(unbook);
    expect((await getMonthCells(room, 2027, 6))[9].status).toBe('available');
    expect((await getMonthCells(room, 2027, 6))[10].status).toBe('booked');
  });

  it('does not add an external booking on a day a guest booking already covers', async () => {
    const room = (await getUnitByPath('casa-tucano'))!;
    await pool.query(
      "INSERT INTO bookings (unit_id, check_in, check_out, status, source) VALUES ($1, '2027-07-01', '2027-07-02', 'confirmed', 'direct')",
      [room.id],
    );
    await upsertCalendarRows([{ unitId: room.id, day: '2027-07-01', open: true, priceCents: 35000, booked: true }]);
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM bookings WHERE source = 'external'");
    expect(rows[0].n).toBe(0);
  });
});

describe('CSV import preparation', () => {
  it('lists the booked days that a file would free, and does not list days still booked', async () => {
    const room = (await getUnitByPath('casa-tucano'))!;
    await upsertCalendarRows([{ unitId: room.id, day: '2027-08-01', open: true, priceCents: 35000, booked: true }]);
    const prepared = await prepareImport('unit,date,price,open,booked\n2,01/08/2027,350,1,0\n2,02/08/2027,350,1,0\n');
    expect(prepared.errors).toEqual([]);
    expect(prepared.clears).toEqual([{ unitId: room.id, day: '2027-08-01' }]);
  });

  it('reports rooms that do not exist without writing anything', async () => {
    const prepared = await prepareImport('unit,date,price,open,booked\nnowhere,01/08/2027,350,1,0\n');
    expect(prepared.unknownLines).toEqual([2]);
    expect(prepared.rows).toEqual([]);
  });

  it('refuses the whole upload when a row is booked and open, with the line in the message', async () => {
    const prepared = await prepareImport('unit,date,price,open,booked\n2,01/08/2027,350,0,0\n2,02/08/2027,350,1,1\n');
    expect(prepared.errors).toEqual(['line 3: A booked date must have open set to 0']);
    expect(prepared.rows).toEqual([]);
    expect(prepared.clears).toEqual([]);
  });
});
