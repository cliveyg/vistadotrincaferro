import type { Metadata } from 'next';
import Link from 'next/link';
import { fmtMoney, galleryHref, localHref, t, type Lang } from '@/i18n';
import { HeroSlideshow } from '@/components/HeroSlideshow';
import { SLIDESHOW_SLUG, getGalleriesForUnit, getGalleryBySlug, getGalleryPhotos, getUnitLeadGallery, galleryTitle, photoAlt } from '@/lib/galleries';
import { listUnits, unitName, unitPath, getStayQuote, isValidRange, type Unit, type StayQuote } from '@/lib/calendar';
import { getContent } from '@/lib/content';
import { BookingSearch } from '@/components/BookingSearch';

export const dynamic = 'force-dynamic';

type SearchResults = {
  from: string;
  to: string;
  invalid: boolean;
  rows: { unit: Unit; quote: StayQuote }[];
};

// Runs the availability search from the query string. Returns null when no search was made.
async function runSearch(
  units: Unit[],
  sp: { unit?: string; from?: string; to?: string },
): Promise<SearchResults | null> {
  if (!sp.from && !sp.to) return null;
  const from = sp.from ?? '';
  const to = sp.to ?? '';
  const valid = isValidRange(from, to) && from < to;
  if (!valid) return { from, to, invalid: true, rows: [] };
  const chosen = units.filter((u) => !sp.unit || String(u.id) === sp.unit);
  const rows = await Promise.all(chosen.map(async (unit) => ({ unit, quote: await getStayQuote(unit, from, to) })));
  return { from, to, invalid: false, rows };
}


export async function generateMetadata({ params }: { params: Promise<{ lang: Lang }> }): Promise<Metadata> {
  const { lang } = await params;
  return {
    title: 'Vista do Trinca Ferro',
    description: t(lang).tagline,
    alternates: {
      canonical: localHref(lang),
      languages: { 'pt-BR': localHref('pt'), 'en-GB': localHref('en') },
    },
  };
}

export default async function HomePage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: Lang }>;
  searchParams: Promise<{ unit?: string; from?: string; to?: string; guests?: string }>;
}) {
  const { lang } = await params;
  const sp = await searchParams;
  const d = t(lang);
  const units = await listUnits();
  const searchResults = await runSearch(units, sp);
  const content = await getContent('home', lang);
  const property = units.find((u) => u.kind === 'property');
  const rooms = units.filter((u) => u.kind === 'room');
  const roomLeads = await Promise.all(rooms.map((u) => getUnitLeadGallery(u.id)));
  const groundsGalleries = (await getGalleriesForUnit(null)).filter((g) => g.slug !== SLIDESHOW_SLUG);
  const slideshow = await getGalleryBySlug(SLIDESHOW_SLUG);
  const slideshowPhotos = slideshow ? await getGalleryPhotos(slideshow.id) : [];
  const texts = await Promise.all(units.map((u) => getContent(`unit-${u.id}`, lang, unitName(u, lang))));
  const textById = new Map(units.map((u, i) => [u.id, texts[i]]));
  const textOf = (id: number) => textById.get(id) ?? { headline: '', intro: '' };
  const propertyHref = localHref(lang, property ? unitPath(property, lang) : '');
  // Slides come from the 'slideshow' gallery (managed in admin). Placeholders show only while it is empty.
  const placeholderSlides = [
    { src: '/placeholders/hero-sea.svg', alt: 'Vista do Trinca Ferro' },
    { src: '/placeholders/hero-hills.svg', alt: 'Vista do Trinca Ferro' },
    { src: '/placeholders/hero-beach.svg', alt: 'Vista do Trinca Ferro' },
  ];
  const slides = slideshowPhotos.length
    ? slideshowPhotos.map((p) => ({ src: p.src, mobileSrc: p.src_mobile ?? undefined, alt: photoAlt(p, lang) }))
    : placeholderSlides;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LodgingBusiness',
    name: 'Vista do Trinca Ferro',
    url: 'https://vistadotrincaferro.com',
    description: content.intro,
  };

  return (
    <main className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <HeroSlideshow slides={slides}>
        <h1>{content.headline}</h1>
        <p>{content.intro}</p>
      </HeroSlideshow>

      <div className="search-wrap">
        <BookingSearch
          lang={lang}
          units={units.map((u) => ({ id: u.id, label: unitName(u, lang) }))}
          values={{ unit: sp.unit, from: sp.from, to: sp.to, guests: sp.guests }}
        />
      </div>

      {searchResults && (
        <section className="section">
          <h2>{d.searchResults} {searchResults.from} → {searchResults.to}</h2>
          {searchResults.invalid && <p className="error" role="alert">{d.searchInvalid}</p>}
          <div className="stay-grid">
            {searchResults.rows.map((r) => (
              <article key={r.unit.id} className="stay-card">
                <div className="stay-body">
                  <h3>{unitName(r.unit, lang)}</h3>
                  <p className={r.quote.available ? 'avail' : 'unavail'}>
                    {r.quote.available ? d.available : d.unavailable}
                  </p>
                  {r.quote.available && (
                    <p className="price">
                      {r.quote.totalCents != null ? (
                        <>{d.searchTotal}: {fmtMoney(r.quote.totalCents, lang)} · {r.quote.nights} {r.quote.nights === 1 ? d.searchNight : d.searchNights}</>
                      ) : d.searchNoPrice}
                    </p>
                  )}
                  <Link className="text-link" href={localHref(lang, unitPath(r.unit, lang))}>{d.stayCta}</Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}


      {property && (
        <section className="section">
          <h2>{d.aboutTitle}</h2>
          <div className="split">
            <div className="photo photo-wide" role="img" aria-label={textOf(property.id).headline} style={{ backgroundImage: 'url(/placeholders/property.svg)' }} />
            <div>
              <h3>{textOf(property.id).headline}</h3>
              <p>{textOf(property.id).intro}</p>
              <Link className="text-link" href={propertyHref}>{d.stayCta}</Link>
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <h2>{d.accommodation}</h2>
        <div className="stay-grid">
          {rooms.map((u, i) => {
            const lead = roomLeads[i];
            const image = lead?.photo?.src ?? `/placeholders/room-${(i % 3) + 1}.svg`;
            const style = { backgroundImage: `url(${image})` };
            const label = unitName(u, lang);
            return (
              <article key={u.id} className="stay-card">
                {lead ? (
                  <Link className="photo" href={galleryHref(lang, lead.gallery.slug)} aria-label={label} style={style} />
                ) : (
                  <div className="photo" role="img" aria-label={label} style={style} />
                )}
                <div className="stay-body">
                  <h3>
                    {lead ? <Link href={galleryHref(lang, lead.gallery.slug)}>{label}</Link> : label}
                  </h3>
                  {textOf(u.id).intro && <p className="muted">{textOf(u.id).intro}</p>}
                  {u.base_price_cents != null && (
                    <p className="price">{d.from} {fmtMoney(u.base_price_cents, lang)} {d.perNight}</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {groundsGalleries.length > 0 && (
        <section className="section">
          <h2>{d.groundsTitle}</h2>
          <ul className="gallery-links">
            {groundsGalleries.map((g) => (
              <li key={g.id}>
                <Link className="text-link" href={galleryHref(lang, g.slug)}>{galleryTitle(g, lang)}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
