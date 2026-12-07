import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAllContent, isScope, type Field } from '@/lib/content';
import { getUnitById } from '@/lib/calendar';
import { saveContentAction } from './actions';

export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  saved: 'Text saved. Changes are live on the public site.',
  'too-long': 'One of the fields is too long (2000 characters max).',
};

const LABELS: Record<Field, string> = { headline: 'Heading', intro: 'Introduction paragraph' };
const MULTILINE: Record<Field, boolean> = { headline: false, intro: true };

export default async function AdminContentEditor({
  params,
  searchParams,
}: {
  params: Promise<{ scope: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const { scope } = await params;
  if (!isScope(scope)) notFound();
  const unitId = scope.startsWith('unit-') ? Number(scope.slice(5)) : null;
  const unit = unitId ? await getUnitById(unitId) : null;
  if (unitId && !unit) notFound();
  const title = unit ? unit.name_en : 'Home page';
  const { msg } = await searchParams;
  const content = await getAllContent(scope);

  return (
    <>
      <p><Link href="/admin/content">← All pages</Link></p>
      <h1>{title}</h1>
      {msg && MESSAGES[msg] && <p className="card" role="status">{MESSAGES[msg]}</p>}
      <p className="muted">Leave a field empty to restore the built-in default. Text is shown as plain text.</p>

      <form action={saveContentAction}>
        <input type="hidden" name="scope" value={scope} />
        {(['pt', 'en', 'fr', 'es'] as const).map((lang) => (
          <fieldset key={lang} className="card">
            <legend><strong>{{ pt: 'Português (Brazil)', en: 'English', fr: 'Français', es: 'Español' }[lang]}</strong></legend>
            {(['headline', 'intro'] as const).map((field) => {
              const id = `${field}_${lang}`;
              const common = { id, name: id, defaultValue: content[lang][field] };
              return (
                <div key={id}>
                  <label htmlFor={id}>{LABELS[field]}</label>
                  {MULTILINE[field]
                    ? <textarea {...common} rows={5} maxLength={2000} />
                    : <input {...common} type="text" maxLength={2000} />}
                </div>
              );
            })}
          </fieldset>
        ))}
        <button type="submit">Save text</button>
      </form>
    </>
  );
}
