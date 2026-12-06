import { beforeEach, describe, expect, it } from 'vitest';
import { generateSync } from 'otplib';
import { pool } from '@/lib/db';
import { getMonthCells, getStayQuote, getUnitByPath, isValidRange, setDaysOpen, setDaysPrice } from '@/lib/calendar';
import { getAllContent, getContent, saveContent } from '@/lib/content';
import { newTotpSecret, verifyTotp } from '@/lib/totp';

// Each test starts from the seeded units with no bookings, calendar overrides or content.
beforeEach(async () => {
  await pool.query('TRUNCATE bookings, calendar_days, page_content, staff_invites, staff_users RESTART IDENTITY CASCADE');
  await pool.query("UPDATE units SET base_price_cents = 35000 WHERE kind = 'room'");
  await pool.query("UPDATE units SET base_price_cents = 60000 WHERE kind = 'property'");
});

const unit = async (path: string) => (await getUnitByPath(path))!;
const bookedDays = (cells: { day: string; available: boolean }[]) =>
  cells.filter((c) => !c.available).map((c) => c.day);

describe('calendar availability', () => {
  it('a whole-property booking blocks every room for the same nights', async () => {
    const property = await unit('vistadotrincaferro');
    await pool.query(
      "INSERT INTO bookings (unit_id, check_in, check_out) VALUES ($1, '2027-03-10', '2027-03-12')",
      [property.id],
    );
    for (const path of ['casa-tucano', 'chales/sete-cores', 'chales/beija-flor']) {
      const cells = await getMonthCells(await unit(path), 2027, 3);
      expect(bookedDays(cells)).toEqual(['2027-03-10', '2027-03-11']);
    }
  });

  it('a room booking blocks the whole property but not sibling rooms', async () => {
    const room = await unit('chales/beija-flor');
    await pool.query(
      "INSERT INTO bookings (unit_id, check_in, check_out) VALUES ($1, '2027-03-05', '2027-03-06')",
      [room.id],
    );
    expect(bookedDays(await getMonthCells(await unit('vistadotrincaferro'), 2027, 3))).toEqual(['2027-03-05']);
    expect(bookedDays(await getMonthCells(await unit('casa-tucano'), 2027, 3))).toEqual([]);
  });

  it('a closed date on the property closes the rooms too', async () => {
    const property = await unit('vistadotrincaferro');
    await setDaysOpen(property.id, '2027-04-01', '2027-04-01', false);
    expect(bookedDays(await getMonthCells(await unit('casa-tucano'), 2027, 4))).toEqual(['2027-04-01']);
  });

  it('cancelled bookings do not block dates', async () => {
    const room = await unit('casa-tucano');
    await pool.query(
      "INSERT INTO bookings (unit_id, check_in, check_out, status) VALUES ($1, '2027-05-01', '2027-05-03', 'cancelled')",
      [room.id],
    );
    expect(bookedDays(await getMonthCells(room, 2027, 5))).toEqual([]);
  });

  it('uses the base price unless a date has an override', async () => {
    const room = await unit('casa-tucano');
    await setDaysPrice(room.id, '2027-06-02', '2027-06-02', 42000);
    const cells = await getMonthCells(room, 2027, 6);
    expect(cells[0].priceCents).toBe(35000);
    expect(cells[1].priceCents).toBe(42000);
  });

  it('validates date ranges', () => {
    expect(isValidRange('2027-01-01', '2027-01-05')).toBe(true);
    expect(isValidRange('2027-01-05', '2027-01-01')).toBe(false);
    expect(isValidRange('2027-02-30', '2027-03-01')).toBe(false);
    expect(isValidRange('2027-01-01', '2028-06-01')).toBe(false);
  });
});

describe('page content', () => {
  it('falls back to defaults, then returns saved text per language', async () => {
    expect((await getContent('home', 'en')).headline).toBe('Vista do Trinca Ferro');

    await saveContent('home', 'en', 'headline', '  Welcome  ');
    expect((await getContent('home', 'en')).headline).toBe('Welcome');
    expect((await getContent('home', 'pt')).headline).toBe('Vista do Trinca Ferro');
  });

  it('an empty value removes the override', async () => {
    await saveContent('unit-1', 'en', 'intro', 'Custom intro');
    await saveContent('unit-1', 'en', 'intro', '   ');
    expect((await getAllContent('unit-1')).en.intro).toBe('');
  });
});

describe('stay quote', () => {
  it('a room is unavailable for nights the property is booked, and totals per-night prices', async () => {
    const property = await unit('vistadotrincaferro');
    const room = await unit('casa-tucano');
    await pool.query(
      "INSERT INTO bookings (unit_id, check_in, check_out) VALUES ($1, '2027-07-10', '2027-07-11')",
      [property.id],
    );
    expect((await getStayQuote(room, '2027-07-09', '2027-07-11'))).toMatchObject({ available: false, nights: 2 });
    expect((await getStayQuote(room, '2027-07-11', '2027-07-13'))).toMatchObject({ available: true, nights: 2, totalCents: 70000 });
  });

  it('uses a date override price in the total', async () => {
    const room = await unit('casa-tucano');
    await setDaysPrice(room.id, '2027-08-01', '2027-08-01', 50000);
    expect((await getStayQuote(room, '2027-08-01', '2027-08-03'))).toMatchObject({ available: true, totalCents: 85000 });
  });
});

describe('staff TOTP', () => {
  it('accepts the current code and rejects a malformed one', () => {
    const secret = newTotpSecret();
    expect(verifyTotp(secret, generateSync({ strategy: 'totp', secret }))).toBe(true);
    expect(verifyTotp(secret, 'abcdef')).toBe(false);
  });
});
