import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '@/lib/db';
import { getMonthCells, getUnitByPath, upsertCalendarRows } from '@/lib/calendar';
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
    expect(rows).toEqual([{ line: 2, unitKey: '2', day: '2026-12-23', price: '450', open: true }]);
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
    await upsertCalendarRows([{ unitId: room.id, day: '2027-03-01', open: true, priceCents: 45000 }]);
    await upsertCalendarRows([{ unitId: room.id, day: '2027-03-01', open: false, priceCents: null }]);
    const cell = (await getMonthCells(room, 2027, 3))[0];
    expect(cell.available).toBe(false);
    expect(cell.priceCents).toBe(45000);
  });

  it('a closed whole-property row closes the rooms too', async () => {
    const property = (await getUnitByPath('vistadotrincaferro'))!;
    const room = (await getUnitByPath('chales/beija-flor'))!;
    await upsertCalendarRows([{ unitId: property.id, day: '2027-04-02', open: false, priceCents: null }]);
    expect((await getMonthCells(room, 2027, 4))[1].available).toBe(false);
  });
});
