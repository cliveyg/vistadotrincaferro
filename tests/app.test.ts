import { beforeEach, describe, expect, it } from 'vitest';
import { generateSync } from 'otplib';
import { pool } from '@/lib/db';
import { getMonthCells, getStayQuote, getUnitByPath, isValidRange, propertyUnavailableDays, setDaysOpen, setDaysPrice } from '@/lib/calendar';
import { attachSession, holdStay, isValidGuest, markPaid, releaseHoldBySession } from '@/lib/bookings';
import { getAllContent, getContent, saveContent } from '@/lib/content';
import { newTotpSecret, verifyTotp } from '@/lib/totp';

// Each test starts from the seeded units with no bookings, calendar overrides or content.
// Every day in the test years has a price equal to the unit's base price, so dates are bookable unless a test removes the price.
beforeEach(async () => {
  await pool.query('TRUNCATE bookings, calendar_days, page_content, staff_invites, staff_users RESTART IDENTITY CASCADE');
  await pool.query("UPDATE units SET base_price_cents = 35000 WHERE kind = 'room'");
  await pool.query("UPDATE units SET base_price_cents = 60000 WHERE kind = 'property'");
  await pool.query(
    `INSERT INTO calendar_days (unit_id, day, price_cents)
     SELECT u.id, d::date, u.base_price_cents
     FROM units u CROSS JOIN generate_series('2026-12-01'::date, '2028-12-31'::date, interval '1 day') d`,
  );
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

  it('a date whose price is cleared is unavailable, though the row stays open', async () => {
    const room = await unit('casa-tucano');
    await pool.query("UPDATE calendar_days SET price_cents = NULL WHERE unit_id = $1 AND day = '2027-06-03'", [room.id]);
    const cell = (await getMonthCells(room, 2027, 6))[2];
    expect(cell).toMatchObject({ day: '2027-06-03', available: false, priceCents: null });
  });

  it('a date with no calendar row is unavailable', async () => {
    const room = await unit('casa-tucano');
    await pool.query("DELETE FROM calendar_days WHERE unit_id = $1 AND day = '2027-06-04'", [room.id]);
    expect((await getMonthCells(room, 2027, 6))[3]).toMatchObject({ day: '2027-06-04', available: false });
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
  it('lists property dates that are closed, unpriced, or wholly booked, but not closed room dates', async () => {
    const property = await unit('vistadotrincaferro');
    const room = await unit('casa-tucano');
    await setDaysOpen(property.id, '2027-09-20', '2027-09-20', false);
    await pool.query("UPDATE calendar_days SET price_cents = NULL WHERE unit_id = $1 AND day = '2027-09-21'", [property.id]);
    await pool.query(
      "INSERT INTO bookings (unit_id, check_in, check_out) VALUES ($1, '2027-09-22', '2027-09-23')",
      [property.id],
    );
    await setDaysOpen(room.id, '2027-09-24', '2027-09-24', false);
    expect(await propertyUnavailableDays('2027-09-20', '2027-09-24')).toEqual(['2027-09-20', '2027-09-21', '2027-09-22']);
  });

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

  it('a stay with an unpriced night is unavailable and has no total', async () => {
    const room = await unit('casa-tucano');
    await pool.query("UPDATE calendar_days SET price_cents = NULL WHERE unit_id = $1 AND day = '2027-08-02'", [room.id]);
    expect((await getStayQuote(room, '2027-08-01', '2027-08-03'))).toMatchObject({ available: false, nights: 2, totalCents: null });
  });
});

describe('online booking', () => {
  const guest = { name: 'Ana Silva', email: 'ana@example.com' };

  // Holds dates and fails the test if the hold is refused.
  const holdOk = async (path: string, from: string, to: string) => {
    const result = await holdStay(await unit(path), from, to, guest);
    if (!result.ok) throw new Error(`hold refused: ${result.reason}`);
    return result;
  };

  it('holds dates as pending at the server price, and a hold blocks overlapping stays', async () => {
    const hold = await holdOk('casa-tucano', '2027-09-01', '2027-09-03');
    expect(hold.amountCents).toBe(70000);
    const { rows } = await pool.query('SELECT status FROM bookings WHERE id = $1', [hold.bookingId]);
    expect(rows[0].status).toBe('pending');
    expect(await holdStay(await unit('casa-tucano'), '2027-09-02', '2027-09-04', guest)).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('a room hold blocks the whole property for those nights', async () => {
    await holdOk('chales/sete-cores', '2027-09-05', '2027-09-06');
    expect(await holdStay(await unit('vistadotrincaferro'), '2027-09-05', '2027-09-06', guest)).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('refuses past dates and stays with an unpriced night', async () => {
    const room = await unit('casa-tucano');
    expect(await holdStay(room, '2020-01-01', '2020-01-03', guest)).toEqual({ ok: false, reason: 'invalid-dates' });
    await pool.query("UPDATE calendar_days SET price_cents = NULL WHERE unit_id = $1 AND day = '2027-10-01'", [room.id]);
    expect(await holdStay(room, '2027-10-01', '2027-10-02', guest)).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('an expired pending hold no longer blocks dates', async () => {
    const room = await unit('casa-tucano');
    await pool.query(
      "INSERT INTO bookings (unit_id, check_in, check_out, status, created_at) VALUES ($1, '2027-11-01', '2027-11-03', 'pending', now() - interval '2 hours')",
      [room.id],
    );
    expect(await getStayQuote(room, '2027-11-01', '2027-11-03')).toMatchObject({ available: true });
    await pool.query('UPDATE bookings SET created_at = now()');
    expect(await getStayQuote(room, '2027-11-01', '2027-11-03')).toMatchObject({ available: false });
  });

  it('confirms a paid hold once, and repeat notifications change nothing', async () => {
    const hold = await holdOk('casa-tucano', '2027-12-01', '2027-12-03');
    await attachSession(hold.bookingId, 'cs_test_paid');
    expect(await markPaid('cs_test_paid', 70000)).toBe('confirmed');
    expect(await markPaid('cs_test_paid', 70000)).toBe('already-confirmed');
  });

  it('does not confirm a hold when a date was closed while the guest was paying', async () => {
    const room = await unit('casa-tucano');
    const hold = await holdOk('casa-tucano', '2028-01-10', '2028-01-12');
    await attachSession(hold.bookingId, 'cs_test_closed');
    await setDaysOpen(room.id, '2028-01-10', '2028-01-10', false);
    expect(await markPaid('cs_test_closed', 70000)).toBe('conflict');
    const { rows } = await pool.query('SELECT status FROM bookings WHERE id = $1', [hold.bookingId]);
    expect(rows[0].status).toBe('pending');
  });

  it('does not confirm a payment for a different amount', async () => {
    const hold = await holdOk('casa-tucano', '2028-02-01', '2028-02-02');
    await attachSession(hold.bookingId, 'cs_test_amount');
    expect(await markPaid('cs_test_amount', 1)).toBe('amount-mismatch');
  });

  it('releasing an expired checkout frees its dates', async () => {
    const room = await unit('casa-tucano');
    const hold = await holdOk('casa-tucano', '2028-03-01', '2028-03-02');
    await attachSession(hold.bookingId, 'cs_test_expired');
    await releaseHoldBySession('cs_test_expired');
    expect(await getStayQuote(room, '2028-03-01', '2028-03-02')).toMatchObject({ available: true });
  });

  it('checks guest name and email', () => {
    expect(isValidGuest('Ana Silva', 'ana@example.com')).toBe(true);
    expect(isValidGuest('A', 'ana@example.com')).toBe(false);
    expect(isValidGuest('Ana Silva', 'not-an-email')).toBe(false);
  });
});

describe('staff TOTP', () => {
  it('accepts the current code and rejects a malformed one', () => {
    const secret = newTotpSecret();
    expect(verifyTotp(secret, generateSync({ strategy: 'totp', secret }))).toBe(true);
    expect(verifyTotp(secret, 'abcdef')).toBe(false);
  });
});
