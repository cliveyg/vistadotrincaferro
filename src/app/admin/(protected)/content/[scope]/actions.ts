'use server';

import { redirect } from 'next/navigation';
import { requireStaff } from '@/lib/auth';
import { MAX_FIELD_LENGTH, isScope, saveContent, type Field } from '@/lib/content';

const FIELDS: Field[] = ['headline', 'intro'];
const LANGS = ['pt', 'en', 'fr', 'es'] as const;

// Server actions are public endpoints, so the staff session is checked here too.
export async function saveContentAction(formData: FormData) {
  await requireStaff();
  const scope = String(formData.get('scope') ?? '');
  if (!isScope(scope)) redirect('/admin/content');

  const values = LANGS.flatMap((lang) =>
    FIELDS.map((field) => ({ lang, field, value: String(formData.get(`${field}_${lang}`) ?? '') })),
  );
  if (values.some((v) => v.value.length > MAX_FIELD_LENGTH)) {
    redirect(`/admin/content/${scope}?msg=too-long`);
  }
  for (const v of values) await saveContent(scope, v.lang, v.field, v.value);
  redirect(`/admin/content/${scope}?msg=saved`);
}
