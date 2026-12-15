'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'node:crypto';
import { requireStaff } from '@/lib/auth';
import { applyImport, prepareImport, savePendingImport, takePendingImport } from '@/lib/calendarImport';

const MAX_CSV_BYTES = 1024 * 1024;

export async function importCalendarAction(formData: FormData) {
  await requireStaff();
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) redirect('/admin/calendar/import?msg=no-file');
  if (file.size > MAX_CSV_BYTES) redirect('/admin/calendar/import?msg=too-big');

  const text = await file.text();
  const prepared = await prepareImport(text);
  if (prepared.errors.length > 0) {
    // Nothing is written if any line is bad, so the file can be fixed and re-uploaded.
    const first = prepared.errors.slice(0, 3).join('; ');
    redirect(`/admin/calendar/import?msg=errors&detail=${encodeURIComponent(first)}`);
  }
  if (prepared.unknownLines.length > 0) {
    redirect(`/admin/calendar/import?msg=unknown-unit&detail=${encodeURIComponent(`lines ${prepared.unknownLines.slice(0, 10).join(', ')}`)}`);
  }
  if (prepared.clears.length > 0) {
    // Booked dates would be freed, so ask first. The file is held until the staff member confirms or the token expires.
    const token = randomUUID();
    await savePendingImport(token, text);
    redirect(`/admin/calendar/import/confirm?token=${token}`);
  }

  await applyImport(prepared.rows);
  revalidatePath('/', 'layout');
  redirect(`/admin/calendar/import?msg=imported&detail=${prepared.rows.length}`);
}

export async function confirmCalendarImportAction(formData: FormData) {
  await requireStaff();
  const token = String(formData.get('token') ?? '');
  const text = token ? await takePendingImport(token) : null;
  if (text === null) redirect('/admin/calendar/import?msg=expired');

  const prepared = await prepareImport(text);
  if (prepared.errors.length > 0 || prepared.unknownLines.length > 0) redirect('/admin/calendar/import?msg=expired');

  await applyImport(prepared.rows);
  revalidatePath('/', 'layout');
  redirect(`/admin/calendar/import?msg=imported&detail=${prepared.rows.length}`);
}
