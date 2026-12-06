import type { Metadata } from 'next';
import Link from 'next/link';
import { localHref, t, type Lang } from '@/i18n';
import { listUnits, unitName } from '@/lib/calendar';
import { getContent } from '@/lib/content';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ lang: Lang }> }): Promise<Metadata> {
  const { lang } = await params;
  return {
    title: 'vistadotrincaferro',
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
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LodgingBusiness',
    name: 'vistadotrincaferro',
    url: 'https://vistadotrincaferro.com',
    description: content.intro,
  };

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <h1>{content.headline}</h1>
      <p>{content.intro}</p>
      <h2>{d.accommodation}</h2>
      {units.map((u) => (
        <Link key={u.id} href={localHref(lang, u.url_path)} className="card unit-card">
          <strong>{unitName(u, lang)}</strong>
          <span className="muted">{d.viewCalendar}</span>
        </Link>
      ))}
    </main>
  );
}
