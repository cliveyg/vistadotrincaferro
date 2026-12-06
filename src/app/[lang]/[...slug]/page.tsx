import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { galleryHref, isLang, localHref, t, type Lang } from '@/i18n';
import { MonthCalendar } from '@/components/MonthCalendar';
import { getMonthCells, getUnitByPath, parseYm, currentYm, unitName, type Unit } from '@/lib/calendar';
import { getGalleriesForUnit, galleryTitle } from '@/lib/galleries';
import { getContent } from '@/lib/content';

export const dynamic = 'force-dynamic';

type Params = Promise<{ lang: string; slug: string[] }>;
type Search = Promise<{ m?: string }>;

async function resolve(params: Params): Promise<{ lang: Lang; unit: Unit } | null> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return null;
  const unit = await getUnitByPath(slug.join('/'));
  return unit ? { lang, unit } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const found = await resolve(params);
  if (!found) return { title: t('en').notFound };
  const { lang, unit } = found;
  const path = unit.url_path;
  return {
    title: unitName(unit, lang),
    alternates: {
      canonical: localHref(lang, path),
      languages: { 'pt-BR': localHref('pt', path), 'en-GB': localHref('en', path) },
    },
  };
}

export default async function UnitPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const found = await resolve(params);
  if (!found) notFound();
  const { lang, unit } = found;
  const d = t(lang);
  const { m } = await searchParams;
  const ym = parseYm(m) ?? currentYm();
  const [cells, content, galleries] = await Promise.all([
    getMonthCells(unit, ym.year, ym.month),
    getContent(`unit-${unit.id}`, lang, unitName(unit, lang)),
    getGalleriesForUnit(unit.id),
  ]);

  return (
    <main>
      <h1>{content.headline}</h1>
      {content.intro && <p>{content.intro}</p>}
      {galleries.length > 0 && (
        <section className="card">
          <h2>{d.photosTitle}</h2>
          <ul className="gallery-links">
            {galleries.map((g) => (
              <li key={g.id}>
                <Link className="text-link" href={galleryHref(lang, g.slug)}>{galleryTitle(g, lang)}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="muted">{unit.kind === 'property' ? d.wholePropertyNote : d.roomNote}</p>
      <MonthCalendar
        lang={lang}
        year={ym.year}
        month={ym.month}
        cells={cells}
        hrefFor={(y, mo) => `${localHref(lang, unit.url_path)}?m=${y}-${String(mo).padStart(2, '0')}`}
      />
    </main>
  );
}
