import { pool } from './db';
import { externalBookingsToClear, listUnits, upsertCalendarRows, type CalendarRow, type Unit } from './calendar';
import { parseCalendarCsv, priceToCents } from './calendarCsv';

// Pending confirmations expire after an hour.
const PENDING_TTL = "interval '1 hour'";

// Accepts room numbers as well as names, so "1" and "Casa Tucano" both work.
// Unit order follows the admin list: 1 = Vista do Trinca Ferro (whole property), 2..4 = rooms.
function resolveUnit(key: string, units: Unit[]): Unit | null {
  const k = key.trim().toLowerCase();
  const byNumber = /^\d+$/.test(k) ? units[Number(k) - 1] : undefined;
  if (byNumber) return byNumber;
  return (
    units.find((u) =>
      [u.url_path, u.url_path_en, u.url_path_fr, u.url_path_es, u.name_pt, u.name_en, u.name_fr, u.name_es]
        .some((n) => n.toLowerCase() === k),
    ) ?? null
  );
}

export type PreparedImport = {
  errors: string[];
  unknownLines: number[];
  rows: CalendarRow[];
  /** Days that are booked now but the file marks not booked. Needs confirmation before applying. */
  clears: { unitId: number; day: string }[];
};

/** Parses and checks a CSV without writing anything. */
export async function prepareImport(text: string): Promise<PreparedImport> {
  const { rows, errors } = parseCalendarCsv(text);
  if (errors.length > 0) {
    return {
      errors: errors.map((e) => `line ${e.line}: ${e.message}`),
      unknownLines: [],
      rows: [],
      clears: [],
    };
  }

  const units = await listUnits();
  const calendar: CalendarRow[] = [];
  const unknownLines: number[] = [];
  for (const r of rows) {
    const unit = resolveUnit(r.unitKey, units);
    if (!unit) {
      unknownLines.push(r.line);
      continue;
    }
    calendar.push({
      unitId: unit.id,
      day: r.day,
      open: r.open,
      priceCents: r.price === '' ? null : priceToCents(r.price),
      booked: r.booked,
    });
  }
  if (unknownLines.length > 0) return { errors: [], unknownLines, rows: [], clears: [] };

  return { errors: [], unknownLines: [], rows: calendar, clears: await externalBookingsToClear(calendar) };
}

/** Writes the rows in one transaction. Units are locked first, as holds are, so imports and bookings do not interleave. */
export async function applyImport(rows: CalendarRow[]) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM units ORDER BY id FOR UPDATE');
    await upsertCalendarRows(rows, client);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function savePendingImport(token: string, csv: string) {
  await pool.query(`DELETE FROM calendar_import_pending WHERE created_at < now() - ${PENDING_TTL}`);
  await pool.query('INSERT INTO calendar_import_pending (token, csv) VALUES ($1, $2)', [token, csv]);
}

export async function loadPendingImport(token: string): Promise<string | null> {
  const { rows } = await pool.query<{ csv: string }>(
    `SELECT csv FROM calendar_import_pending WHERE token = $1 AND created_at > now() - ${PENDING_TTL}`,
    [token],
  );
  return rows[0]?.csv ?? null;
}

/** Returns the pending CSV and removes it, so a confirmation can only be applied once. */
export async function takePendingImport(token: string): Promise<string | null> {
  const { rows } = await pool.query<{ csv: string }>(
    `DELETE FROM calendar_import_pending WHERE token = $1 AND created_at > now() - ${PENDING_TTL} RETURNING csv`,
    [token],
  );
  return rows[0]?.csv ?? null;
}
