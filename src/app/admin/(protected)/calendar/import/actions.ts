'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireStaff } from '@/lib/auth';
import { listUnits, upsertCalendarRows, type CalendarRow, type Unit } from '@/lib/calendar';
import { parseCalendarCsv, priceToCents } from '@/lib/calendarCsv';

const MAX_CSV_BYTES = 1024 * 1024;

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

export async function importCalendarAction(formData: FormData) {
  await requireStaff();
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) redirect('/admin/calendar/import?msg=no-file');
  if (file.size > MAX_CSV_BYTES) redirect('/admin/calendar/import?msg=too-big');

  const { rows, errors } = parseCalendarCsv(await file.text());
  if (errors.length > 0) {
    // Nothing is written if any line is bad, so the file can be fixed and re-uploaded.
    const first = errors.slice(0, 3).map((e) => `line ${e.line}: ${e.message}`).join('; ');
    redirect(`/admin/calendar/import?msg=errors&detail=${encodeURIComponent(first)}`);
  }

  const units = await listUnits();
  const calendar: CalendarRow[] = [];
  const unknown: number[] = [];
  for (const r of rows) {
    const unit = resolveUnit(r.unitKey, units);
    if (!unit) {
      unknown.push(r.line);
      continue;
    }
    calendar.push({
      unitId: unit.id,
      day: r.day,
      open: r.open,
      priceCents: r.price === '' ? null : priceToCents(r.price),
    });
  }
  if (unknown.length > 0) {
    redirect(`/admin/calendar/import?msg=unknown-unit&detail=${encodeURIComponent(`lines ${unknown.slice(0, 10).join(', ')}`)}`);
  }

  await upsertCalendarRows(calendar);
  revalidatePath('/', 'layout');
  redirect(`/admin/calendar/import?msg=imported&detail=${calendar.length}`);
}
