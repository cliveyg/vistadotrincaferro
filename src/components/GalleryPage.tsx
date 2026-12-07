import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { galleryHref, isLang, localHref, t, type Lang } from '@/i18n';
import { getUnitById, unitName, unitPath } from '@/lib/calendar';
import { getGalleryBySlug, getGalleryPhotos, galleryTitle, photoAlt } from '@/lib/galleries';

type Params = Promise<{ lang: string; slug: string }>;

async function load(params: Params) {
  const { lang, slug } = await params;
  if (!isLang(lang)) return null;
  const gallery = await getGalleryBySlug(slug);
  return gallery ? { lang: lang as Lang, gallery } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const found = await load(params);
  if (!found) return { title: t('en').notFound };
  const { lang, gallery } = found;
  return {
    title: galleryTitle(gallery, lang),
    alternates: {
      canonical: galleryHref(lang, gallery.slug),
      languages: { 'pt-BR': galleryHref('pt', gallery.slug), 'en-GB': galleryHref('en', gallery.slug) },
    },
  };
}

// Shared by /galeria/[slug] (Portuguese) and /gallery/[slug] (English).
export default async function GalleryPage({ params }: { params: Params }) {
  const found = await load(params);
  if (!found) notFound();
  const { lang, gallery } = found;
  const d = t(lang);
  const [photos, unit] = await Promise.all([
    getGalleryPhotos(gallery.id),
    gallery.unit_id ? getUnitById(gallery.unit_id) : Promise.resolve(null),
  ]);

  return (
    <main>
      <h1>{galleryTitle(gallery, lang)}</h1>
      {unit && (
        <p>
          <Link className="text-link" href={localHref(lang, unitPath(unit, lang))}>{unitName(unit, lang)}</Link>
        </p>
      )}
      {photos.length === 0 && <p className="muted">{d.noPhotos}</p>}
      <div className="gallery-grid">
        {photos.map((p) => (
          <figure key={p.id} className="gallery-item">
            <img
              src={p.src}
              alt={photoAlt(p, lang)}
              width={p.width ?? undefined}
              height={p.height ?? undefined}
              loading="lazy"
            />
            {p.attribution && (
              <figcaption className="muted">
                {p.attribution}
                {p.source_url && (
                  <>
                    {' · '}
                    <a href={p.source_url} rel="noopener noreferrer" target="_blank">{d.source}</a>
                  </>
                )}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
    </main>
  );
}
