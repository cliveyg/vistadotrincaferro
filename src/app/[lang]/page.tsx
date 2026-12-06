import type { Metadata } from 'next';
import Link from 'next/link';
import { fmtMoney, galleryHref, localHref, t, type Lang } from '@/i18n';
import { HeroSlideshow } from '@/components/HeroSlideshow';
import { getGalleriesForUnit, galleryTitle } from '@/lib/galleries';
import { listUnits, unitName, unitPath } from '@/lib/calendar';
import { getContent } from '@/lib/content';

export const dynamic = 'force-dynamic';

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

export default async function HomePage({ params }: { params: Promise<{ lang: Lang }> }) {
  const { lang } = await params;
  const d = t(lang);
  const units = await listUnits();
  const content = await getContent('home', lang);
  const property = units.find((u) => u.kind === 'property');
  const rooms = units.filter((u) => u.kind === 'room');
  const groundsGalleries = await getGalleriesForUnit(null);
  const texts = await Promise.all(units.map((u) => getContent(`unit-${u.id}`, lang, unitName(u, lang))));
  const textById = new Map(units.map((u, i) => [u.id, texts[i]]));
  const textOf = (id: number) => textById.get(id) ?? { headline: '', intro: '' };
  const propertyHref = localHref(lang, property ? unitPath(property, lang) : '');
  // Placeholder photos until the gallery uploads replace them.
  const slides = [
    { src: '/placeholders/hero-sea.svg', alt: 'Vista do Trinca Ferro' },
    { src: '/placeholders/hero-hills.svg', alt: 'Vista do Trinca Ferro' },
    { src: '/placeholders/hero-beach.svg', alt: 'Vista do Trinca Ferro' },
  ];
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
        <nav className="booking-bar" aria-label={d.availability}>
          {units.map((u) => (
            <Link key={u.id} href={localHref(lang, unitPath(u, lang))} className="booking-chip">
              {unitName(u, lang)}
            </Link>
          ))}
        </nav>
      </HeroSlideshow>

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
          {rooms.map((u, i) => (
            <article key={u.id} className="stay-card">
              <div
                className="photo"
                role="img"
                aria-label={unitName(u, lang)}
                style={{ backgroundImage: `url(/placeholders/room-${(i % 3) + 1}.svg)` }}
              />
              <div className="stay-body">
                <h3>{unitName(u, lang)}</h3>
                {textOf(u.id).intro && <p className="muted">{textOf(u.id).intro}</p>}
                {u.base_price_cents != null && (
                  <p className="price">{d.from} {fmtMoney(u.base_price_cents, lang)} {d.perNight}</p>
                )}
                <Link className="text-link" href={localHref(lang, unitPath(u, lang))}>{d.stayCta}</Link>
              </div>
            </article>
          ))}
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
