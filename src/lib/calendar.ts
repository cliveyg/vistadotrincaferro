import type pg from 'pg';
import { pool } from './db';
import type { Lang } from '@/i18n';

export type Unit = {
  id: number;
  url_path: string;
  url_path_en: string;
  url_path_fr: string;
  url_path_es: string;
  kind: 'property' | 'room';
  name_pt: string;
  name_en: string;
  name_fr: string;
  name_es: string;
  base_price_cents: number | null;
};

export type DayStatus = 'available' | 'closed' | 'booked' | 'unpriced';
export type DayCell = { day: string; available: boolean; status: DayStatus; priceCents: number | null };

const UNIT_COLS =
  'id, url_path, url_path_en, url_path_fr, url_path_es, kind, name_pt, name_en, name_fr, name_es, base_price_cents';
const PATH_COLUMN: Record<Lang, string> = {
  pt: 'url_path',
  en: 'url_path_en',
  fr: 'url_path_fr',
  es: 'url_path_es',
};

export const unitName = (u: Unit, lang: Lang) => u[`name_${lang}`];

/** Path (no leading slash) for a unit in the given language, e.g. chales/beija-flor or chalets/beija-flor. */
export const unitPath = (u: Unit, lang: Lang) => u[PATH_COLUMN[lang] as 'url_path'];

export async function listUnits(): Promise<Unit[]> {
  const { rows } = await pool.query<Unit>(`SELECT ${UNIT_COLS} FROM units ORDER BY sort_order, id`);
  return rows;
}

/** Looks a unit up by the path for one language, so /en/chales/... does not match. */
export async function getUnitByPath(path: string, lang: Lang = 'pt'): Promise<Unit | null> {
  const { rows } = await pool.query<Unit>(
    `SELECT ${UNIT_COLS} FROM units WHERE ${PATH_COLUMN[lang]} = $1`,
    [path],
  );
  return rows[0] ?? null;
}

/** Finds a unit by a path in any language. Used to map a page to its equivalent in another language. */
export async function findUnitByAnyPath(path: string): Promise<Unit | null> {
  const { rows } = await pool.query<Unit>(
    `SELECT ${UNIT_COLS} FROM units WHERE url_path = $1 OR url_path_en = $1 OR url_path_fr = $1 OR url_path_es = $1 LIMIT 1`,
    [path],
  );
  return rows[0] ?? null;
}

export async function getUnitById(id: number): Promise<Unit | null> {
  const { rows } = await pool.query<Unit>(`SELECT ${UNIT_COLS} FROM units WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/** Minutes a pending (unpaid) booking holds its dates. BOOKING_HOLD_MINUTES must be a whole number; it is interpolated into SQL. */
const configuredHold = Number(process.env.BOOKING_HOLD_MINUTES ?? 30);
export const HOLD_MINUTES = Number.isInteger(configuredHold) && configuredHold > 0 ? configuredHold : 30;

/** Confirmed bookings block dates. Pending ones block only while their checkout hold is fresh. */
export const blockingBooking = (alias: string) =>
  `(${alias}.status = 'confirmed' OR (${alias}.status = 'pending' AND ${alias}.created_at > now() - interval '${HOLD_MINUTES} minutes'))`;

/** Anything that can run queries: the pool, or a client inside a transaction. */
export type Db = Pick<pg.Pool, 'query'>;

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function parseYm(s: string | undefined): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(s ?? '');
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? { year, month } : null;
}

export function currentYm(): { year: number; month: number } {
  const now = new Date();
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
}

/**
 * A date is unavailable for a unit if the unit itself is closed or booked, or if any related unit is.
 * Related units: the property relates to every room, and each room relates to the property.
 * Pending bookings hold their dates only for HOLD_MINUTES, while guests are paying.
 * A date with no price of its own is unavailable. The base price does not make a date bookable.
 */
export async function getMonthCells(unit: Unit, year: number, month: number): Promise<DayCell[]> {
  const { rows } = await pool.query(
    `WITH rel AS (
        SELECT id FROM units WHERE id = $1
        UNION
        SELECT v.id FROM units t JOIN units v
          ON (t.kind = 'property' AND v.kind = 'room') OR (t.kind = 'room' AND v.kind = 'property')
        WHERE t.id = $1
      ),
      days AS (
        SELECT generate_series($2::date, $3::date, interval '1 day')::date AS day
      )
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
        EXISTS (SELECT 1 FROM calendar_days cd
                 WHERE cd.unit_id IN (SELECT id FROM rel) AND cd.day = d.day AND NOT cd.is_open) AS closed,
        EXISTS (SELECT 1 FROM bookings b
                 WHERE b.unit_id IN (SELECT id FROM rel) AND ${blockingBooking('b')}
                   AND d.day >= b.check_in AND d.day < b.check_out) AS booked,
        (SELECT cd.price_cents FROM calendar_days cd WHERE cd.unit_id = $1 AND cd.day = d.day) AS price_cents
      FROM days d
      ORDER BY d.day`,
    [unit.id, ymd(year, month, 1), ymd(year, month, daysInMonth(year, month))],
  );
  return rows.map((r) => {
    // Booked takes priority over closed, and closed over unpriced, so the most important reason is shown.
    const status: DayStatus = r.booked ? 'booked' : r.closed ? 'closed' : r.price_cents == null ? 'unpriced' : 'available';
    return { day: r.day, available: status === 'available', status, priceCents: r.price_cents };
  });
}

/** Validates YYYY-MM-DD bounds: real dates, from <= to, at most 366 days. */
export function isValidRange(from: string, to: string): boolean {
  const isDate = (s: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
  if (!isDate(from) || !isDate(to) || from > to) return false;
  const spanDays = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  return spanDays <= 366;
}

export type StayQuote = { available: boolean; nights: number; totalCents: number | null };

/**
 * Availability and total price for nights from check-in up to, not including, check-out. Same blocking rules as the calendar.
 * A night with no price of its own blocks the stay, so the total is never partial.
 */
export async function getStayQuote(unit: Unit, from: string, to: string, db: Db = pool): Promise<StayQuote> {
  const { rows } = await db.query(
    `WITH rel AS (
        SELECT id FROM units WHERE id = $1
        UNION
        SELECT v.id FROM units t JOIN units v
          ON (t.kind = 'property' AND v.kind = 'room') OR (t.kind = 'room' AND v.kind = 'property')
        WHERE t.id = $1
      ),
      nights AS (
        SELECT n.day,
          EXISTS (SELECT 1 FROM calendar_days cd
                   WHERE cd.unit_id IN (SELECT id FROM rel) AND cd.day = n.day AND NOT cd.is_open)
          OR EXISTS (SELECT 1 FROM bookings b
                   WHERE b.unit_id IN (SELECT id FROM rel) AND ${blockingBooking('b')}
                     AND n.day >= b.check_in AND n.day < b.check_out)
          OR NOT EXISTS (SELECT 1 FROM calendar_days cd
                   WHERE cd.unit_id = $1 AND cd.day = n.day AND cd.price_cents IS NOT NULL) AS blocked,
          (SELECT cd.price_cents FROM calendar_days cd WHERE cd.unit_id = $1 AND cd.day = n.day) AS price_cents
        FROM (SELECT generate_series($2::date, $3::date - 1, interval '1 day')::date AS day) n
      )
      SELECT
        count(*)::int AS nights,
        bool_or(blocked) AS blocked,
        CASE WHEN bool_or(price_cents IS NULL) THEN NULL ELSE sum(price_cents)::bigint END AS total_cents
      FROM nights`,
    [unit.id, from, to],
  );
  const r = rows[0];
  return {
    available: r.nights > 0 && !r.blocked,
    nights: r.nights,
    totalCents: r.total_cents == null ? null : Number(r.total_cents),
  };
}


export async function setDaysOpen(unitId: number, from: string, to: string, open: boolean) {
  await pool.query(
    `INSERT INTO calendar_days (unit_id, day, is_open)
     SELECT $1, d::date, $4 FROM generate_series($2::date, $3::date, interval '1 day') d
     ON CONFLICT (unit_id, day) DO UPDATE SET is_open = EXCLUDED.is_open`,
    [unitId, from, to, open],
  );
}

/**
 * Days in the range (inclusive) when the whole property is unavailable: closed, unpriced, or booked as a whole.
 * Room closures and room bookings are not counted, so a closed room date can still be reopened.
 */
export async function propertyUnavailableDays(from: string, to: string): Promise<string[]> {
  const { rows } = await pool.query<{ day: string }>(
    `WITH p AS (SELECT id FROM units WHERE kind = 'property' ORDER BY id LIMIT 1),
      days AS (SELECT generate_series($1::date, $2::date, interval '1 day')::date AS day)
     SELECT to_char(days.day, 'YYYY-MM-DD') AS day
     FROM days CROSS JOIN p
     WHERE NOT EXISTS (SELECT 1 FROM calendar_days cd
                        WHERE cd.unit_id = p.id AND cd.day = days.day AND cd.is_open AND cd.price_cents IS NOT NULL)
        OR EXISTS (SELECT 1 FROM bookings b
                    WHERE b.unit_id = p.id AND ${blockingBooking('b')}
                      AND days.day >= b.check_in AND days.day < b.check_out)
     ORDER BY days.day`,
    [from, to],
  );
  return rows.map((r) => r.day);
}

export async function setDaysPrice(unitId: number, from: string, to: string, priceCents: number) {
  await pool.query(
    `INSERT INTO calendar_days (unit_id, day, price_cents)
     SELECT $1, d::date, $4 FROM generate_series($2::date, $3::date, interval '1 day') d
     ON CONFLICT (unit_id, day) DO UPDATE SET price_cents = EXCLUDED.price_cents`,
    [unitId, from, to, priceCents],
  );
}

export type CalendarRow = { unitId: number; day: string; open: boolean; priceCents: number | null; booked: boolean };

/**
 * Upserts many day rows in one statement, then syncs booked days. Used by the CSV import.
 * A booked day is a one-night booking with source 'external'. Unbooked days remove only those external bookings.
 * Direct guest bookings are never changed here, and a booked day that a guest booking already covers is not duplicated.
 */
export async function upsertCalendarRows(rows: CalendarRow[], db: Db = pool) {
  if (rows.length === 0) return;
  await db.query(
    `INSERT INTO calendar_days (unit_id, day, is_open, price_cents)
     SELECT * FROM unnest($1::int[], $2::date[], $3::bool[], $4::int[])
     ON CONFLICT (unit_id, day) DO UPDATE
       SET is_open = EXCLUDED.is_open,
           price_cents = COALESCE(EXCLUDED.price_cents, calendar_days.price_cents)`,
    [
      rows.map((r) => r.unitId),
      rows.map((r) => r.day),
      rows.map((r) => r.open),
      rows.map((r) => r.priceCents),
    ],
  );

  const booked = rows.filter((r) => r.booked);
  if (booked.length > 0) {
    await db.query(
      `INSERT INTO bookings (unit_id, check_in, check_out, status, source)
       SELECT r.unit_id, r.day, r.day + 1, 'confirmed', 'external'
       FROM unnest($1::int[], $2::date[]) AS r(unit_id, day)
       WHERE NOT EXISTS (SELECT 1 FROM bookings b
                          WHERE b.unit_id = r.unit_id AND b.source <> 'external' AND ${blockingBooking('b')}
                            AND r.day >= b.check_in AND r.day < b.check_out)
       ON CONFLICT (unit_id, check_in) WHERE source = 'external' DO NOTHING`,
      [booked.map((r) => r.unitId), booked.map((r) => r.day)],
    );
  }

  const unbooked = rows.filter((r) => !r.booked);
  if (unbooked.length > 0) {
    await db.query(
      `DELETE FROM bookings b USING unnest($1::int[], $2::date[]) AS r(unit_id, day)
       WHERE b.source = 'external' AND b.unit_id = r.unit_id
         AND b.check_in = r.day AND b.check_out = r.day + 1`,
      [unbooked.map((r) => r.unitId), unbooked.map((r) => r.day)],
    );
  }
}

/** Unit and day pairs that the import would free: booked by an external booking now, but marked not booked in the file. */
export async function externalBookingsToClear(rows: CalendarRow[]): Promise<{ unitId: number; day: string }[]> {
  const unbooked = rows.filter((r) => !r.booked);
  if (unbooked.length === 0) return [];
  const { rows: found } = await pool.query<{ unit_id: number; day: string }>(
    `SELECT r.unit_id, to_char(r.day, 'YYYY-MM-DD') AS day
     FROM unnest($1::int[], $2::date[]) AS r(unit_id, day)
     WHERE EXISTS (SELECT 1 FROM bookings b
                    WHERE b.source = 'external' AND b.unit_id = r.unit_id
                      AND b.check_in = r.day AND b.check_out = r.day + 1)
     ORDER BY r.unit_id, r.day`,
    [unbooked.map((r) => r.unitId), unbooked.map((r) => r.day)],
  );
  return found.map((r) => ({ unitId: r.unit_id, day: r.day }));
}
