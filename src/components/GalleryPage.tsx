import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GalleryLightbox } from '@/components/GalleryLightbox';
import { galleryHref, isLang, localHref, t, type Lang } from '@/i18n';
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
  const photos = await getGalleryPhotos(gallery.id);

  return (
    <main>
      <Link className="gallery-back" href={localHref(lang)}>← {d.home}</Link>
      <h1 className="gallery-title">{galleryTitle(gallery, lang)}</h1>
      {photos.length === 0 && <p className="muted">{d.noPhotos}</p>}
      <GalleryLightbox
        photos={photos.map((p) => ({
          id: p.id,
          src: p.src,
          mobileSrc: p.src_mobile,
          alt: photoAlt(p, lang),
          width: p.width,
          height: p.height,
          attribution: p.attribution,
          source_url: p.source_url,
        }))}
        labels={{ close: d.lightboxClose, previous: d.lightboxPrev, next: d.lightboxNext, source: d.source }}
      />
    </main>
  );
}
