import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { galleryHref, isLang, localHref, t, type Lang } from '@/i18n';
import { MonthCalendar } from '@/components/MonthCalendar';
import { getMonthCells, getStayQuote, getUnitByPath, parseYm, currentYm, unitName, unitPath, isValidRange, type Unit } from '@/lib/calendar';
import { isBookableRange } from '@/lib/bookings';
import { BookingPanel } from '@/components/BookingPanel';
import { getGalleriesForUnit, galleryTitle } from '@/lib/galleries';
import { getContent } from '@/lib/content';

export const dynamic = 'force-dynamic';

type Params = Promise<{ lang: string; slug: string[] }>;
type Search = Promise<{ m?: string; from?: string; to?: string; booking?: string }>;

async function resolve(params: Params): Promise<{ lang: Lang; unit: Unit } | null> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return null;
  const unit = await getUnitByPath(slug.join('/'), lang);
  return unit ? { lang, unit } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const found = await resolve(params);
  if (!found) return { title: t('en').notFound };
  const { lang, unit } = found;
  return {
    title: unitName(unit, lang),
    alternates: {
      canonical: localHref(lang, unitPath(unit, lang)),
      languages: {
        'pt-BR': localHref('pt', unit.url_path),
        'en-GB': localHref('en', unit.url_path_en),
      },
    },
  };
}

export default async function UnitPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const found = await resolve(params);
  if (!found) notFound();
  const { lang, unit } = found;
  const d = t(lang);
  const { m, from = '', to = '', booking } = await searchParams;
  const ym = parseYm(m) ?? currentYm();
  const bookable = from && to && isValidRange(from, to) && from < to && isBookableRange(from, to);
  const [cells, content, galleries, quote] = await Promise.all([
    getMonthCells(unit, ym.year, ym.month),
    getContent(`unit-${unit.id}`, lang, unitName(unit, lang)),
    getGalleriesForUnit(unit.id),
    bookable ? getStayQuote(unit, from, to) : Promise.resolve(null),
  ]);
  const bookingCode = booking ?? (from && to && !bookable ? 'invalid-dates' : undefined);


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
        hrefFor={(y, mo) => `${localHref(lang, unitPath(unit, lang))}?m=${y}-${String(mo).padStart(2, '0')}`}
      />
      <section className="card">
        <h2>{d.bookTitle}</h2>
        <BookingPanel
          lang={lang}
          unitId={unit.id}
          from={from}
          to={to}
          quote={quote}
          bookingCode={bookingCode}
          paymentsEnabled={Boolean(process.env.STRIPE_SECRET_KEY)}
        />
      </section>
    </main>
  );
}
