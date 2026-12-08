import type pg from 'pg';
import { pool } from './db';
import { blockingBooking, getStayQuote, isValidRange, type Unit } from './calendar';

export type HoldFailure = 'invalid-dates' | 'unavailable' | 'no-price';
export type HoldResult =
  | { ok: true; bookingId: number; amountCents: number }
  | { ok: false; reason: HoldFailure };

export type PaidOutcome =
  | 'confirmed'
  | 'already-confirmed'
  | 'conflict'
  | 'amount-mismatch'
  | 'cancelled'
  | 'missing';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidGuest(name: string, email: string): boolean {
  return name.length >= 2 && name.length <= 120 && email.length <= 254 && EMAIL.test(email);
}

/** Today's date at the guesthouse (Brazil), as YYYY-MM-DD. */
export function todayInBrazil(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function isBookableRange(from: string, to: string): boolean {
  return isValidRange(from, to) && from < to && from >= todayInBrazil();
}

/**
 * Runs fn in a transaction after locking every unit row in a fixed order.
 * Concurrent bookings and payment confirmations wait for each other, so two guests cannot take the same dates.
 */
async function inTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM units ORDER BY id FOR UPDATE');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Checks availability and price on the server, then holds the dates as a pending booking. */
export async function holdStay(
  unit: Unit,
  from: string,
  to: string,
  guest: { name: string; email: string },
): Promise<HoldResult> {
  if (!isBookableRange(from, to)) return { ok: false, reason: 'invalid-dates' };
  return inTransaction(async (client) => {
    const quote = await getStayQuote(unit, from, to, client);
    if (!quote.available) return { ok: false, reason: 'unavailable' };
    if (quote.totalCents == null || quote.totalCents <= 0) return { ok: false, reason: 'no-price' };
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO bookings (unit_id, check_in, check_out, status, source, guest_name, guest_email, amount_cents)
       VALUES ($1, $2, $3, 'pending', 'direct', $4, $5, $6)
       RETURNING id`,
      [unit.id, from, to, guest.name, guest.email, quote.totalCents],
    );
    return { ok: true, bookingId: rows[0].id, amountCents: quote.totalCents };
  });
}

export async function attachSession(bookingId: number, sessionId: string): Promise<void> {
  await pool.query(
    "UPDATE bookings SET stripe_session_id = $2 WHERE id = $1 AND status = 'pending'",
    [bookingId, sessionId],
  );
}

/** Releases a hold whose checkout failed to start, or whose Stripe session expired unpaid. */
export async function cancelHold(bookingId: number): Promise<void> {
  await pool.query("UPDATE bookings SET status = 'cancelled' WHERE id = $1 AND status = 'pending'", [bookingId]);
}

export async function releaseHoldBySession(sessionId: string): Promise<void> {
  await pool.query(
    "UPDATE bookings SET status = 'cancelled' WHERE stripe_session_id = $1 AND status = 'pending'",
    [sessionId],
  );
}

/**
 * Confirms a paid booking. If the dates were taken or closed while the guest was paying, the booking is not
 * confirmed and the caller must refund. Safe to call more than once for the same session.
 */
export async function markPaid(sessionId: string, amountPaidCents: number | null): Promise<PaidOutcome> {
  return inTransaction(async (client) => {
    const { rows } = await client.query<{
      id: number;
      unit_id: number;
      check_in: string;
      check_out: string;
      status: string;
      amount_cents: number | null;
    }>(
      `SELECT id, unit_id, to_char(check_in, 'YYYY-MM-DD') AS check_in,
              to_char(check_out, 'YYYY-MM-DD') AS check_out, status, amount_cents
         FROM bookings WHERE stripe_session_id = $1 FOR UPDATE`,
      [sessionId],
    );
    const b = rows[0];
    if (!b) return 'missing';
    if (b.status === 'confirmed') return 'already-confirmed';
    if (b.status === 'cancelled') return 'cancelled';
    if (amountPaidCents !== b.amount_cents) return 'amount-mismatch';

    const { rows: conflicts } = await client.query<{ conflict: boolean }>(
      `WITH rel AS (
          SELECT id FROM units WHERE id = $1 OR kind <> (SELECT kind FROM units WHERE id = $1)
        )
        SELECT
          EXISTS (SELECT 1 FROM bookings o
                   WHERE o.id <> $2 AND o.unit_id IN (SELECT id FROM rel) AND ${blockingBooking('o')}
                     AND o.check_in < $4::date AND o.check_out > $3::date)
          OR EXISTS (SELECT 1 FROM calendar_days cd
                   WHERE cd.unit_id IN (SELECT id FROM rel) AND NOT cd.is_open
                     AND cd.day >= $3::date AND cd.day < $4::date) AS conflict`,
      [b.unit_id, b.id, b.check_in, b.check_out],
    );
    if (conflicts[0].conflict) return 'conflict';

    await client.query("UPDATE bookings SET status = 'confirmed' WHERE id = $1", [b.id]);
    return 'confirmed';
  });
}
