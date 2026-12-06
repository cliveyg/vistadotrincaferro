import { pool } from './db';
import { LANGS, t, type Lang } from '@/i18n';

export type Field = 'headline' | 'intro';
export type Scope = 'home' | `unit-${number}`;

export type Content = Record<Field, string>;

const SCOPE_RE = /^(home|unit-[1-9][0-9]{0,8})$/;
export const isScope = (s: string): s is Scope => SCOPE_RE.test(s);
export const MAX_FIELD_LENGTH = 2000;

/** Defaults used until an admin saves text for a scope. */
export function defaultContent(scope: Scope, lang: Lang, unitName?: string): Content {
  if (scope === 'home') {
    return { headline: 'Vista do Trinca Ferro', intro: t(lang).tagline };
  }
  return { headline: unitName ?? '', intro: '' };
}

/** Returns the saved text for a scope in one language, falling back to defaults per field. */
export async function getContent(scope: Scope, lang: Lang, unitName?: string): Promise<Content> {
  const { rows } = await pool.query<{ field: Field; value: string }>(
    'SELECT field, value FROM page_content WHERE scope = $1 AND lang = $2',
    [scope, lang],
  );
  const content = defaultContent(scope, lang, unitName);
  for (const r of rows) content[r.field] = r.value;
  return content;
}

/** Admin view: saved values for both languages (empty string when not set). */
export async function getAllContent(scope: Scope): Promise<Record<Lang, Content>> {
  const { rows } = await pool.query<{ field: Field; lang: Lang; value: string }>(
    'SELECT field, lang, value FROM page_content WHERE scope = $1',
    [scope],
  );
  const out = Object.fromEntries(
    LANGS.map((l) => [l, { headline: '', intro: '' }]),
  ) as Record<Lang, Content>;
  for (const r of rows) out[r.lang][r.field] = r.value;
  return out;
}

/** Saves text as plain text. Empty values delete the row so the default applies again. */
export async function saveContent(scope: Scope, lang: Lang, field: Field, value: string) {
  const trimmed = value.trim();
  if (trimmed === '') {
    await pool.query('DELETE FROM page_content WHERE scope = $1 AND lang = $2 AND field = $3', [scope, lang, field]);
    return;
  }
  await pool.query(
    `INSERT INTO page_content (scope, field, lang, value, updated_at) VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (scope, field, lang) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [scope, field, lang, trimmed],
  );
}
