'use client';

import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { wrapIndex } from '@/lib/gallery-nav';

export type LightboxPhoto = {
  id: number;
  src: string;
  mobileSrc: string | null;
  alt: string;
  width: number | null;
  height: number | null;
  attribution: string | null;
  source_url: string | null;
};

export type LightboxLabels = { close: string; previous: string; next: string; source: string };

const SWIPE_PX = 40;
const PHONE = '(max-width: 719px)';

// Phones get the ~1080px copy; the full-size original is only fetched on larger screens.
const pickSrc = (p: LightboxPhoto) => (window.matchMedia(PHONE).matches ? p.mobileSrc : null) ?? p.src;

export function GalleryLightbox({ photos, labels }: { photos: LightboxPhoto[]; labels: LightboxLabels }) {
  const [open, setOpen] = useState<number | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const closeBtn = useRef<HTMLButtonElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const count = photos.length;
  const isOpen = open !== null;

  // Functional updates keep fast repeated presses in step with each other.
  const go = (dir: 1 | -1) => setOpen((i) => (i === null ? i : wrapIndex(i, dir, count)));

  // Keyboard, scroll lock and focus. Focus returns to the thumbnail that opened the lightbox.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      else if (e.key === 'ArrowRight' && count > 1) setOpen((i) => (i === null ? i : wrapIndex(i, 1, count)));
      else if (e.key === 'ArrowLeft' && count > 1) setOpen((i) => (i === null ? i : wrapIndex(i, -1, count)));
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    closeBtn.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      trigger.current?.focus();
    };
  }, [isOpen, count]);

  // Warm the neighbours so the next press shows the photo without a flash.
  useEffect(() => {
    if (open === null || count < 2) return;
    for (const dir of [1, -1] as const) {
      new Image().src = pickSrc(photos[wrapIndex(open, dir, count)]);
    }
  }, [open, count, photos]);

  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (count > 1 && Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
  };

  const current = open === null ? null : photos[open];

  return (
    <>
      <div className="gallery-grid">
        {photos.map((p, i) => (
          <figure key={p.id} className="gallery-item">
            <button
              type="button"
              className="gallery-open"
              onClick={(e) => {
                trigger.current = e.currentTarget;
                setOpen(i);
              }}
            >
              <img
                src={p.mobileSrc ?? p.src}
                alt={p.alt}
                width={p.width ?? undefined}
                height={p.height ?? undefined}
                loading="lazy"
                decoding="async"
              />
            </button>
            {p.attribution && (
              <figcaption className="muted">
                {p.attribution}
                {p.source_url && (
                  <>
                    {' · '}
                    <a href={p.source_url} rel="noopener noreferrer" target="_blank">{labels.source}</a>
                  </>
                )}
              </figcaption>
            )}
          </figure>
        ))}
      </div>

      {current && open !== null && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={current.alt}
          onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
          onTouchEnd={onTouchEnd}
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(null); }}
        >
          <div className="lightbox-top">
            <span className="lightbox-count">{count > 1 ? `${open + 1} / ${count}` : ''}</span>
            <button
              ref={closeBtn}
              type="button"
              className="lightbox-close"
              onClick={() => setOpen(null)}
              aria-label={labels.close}
            >
              ×
            </button>
          </div>

          <div className="lightbox-stage">
            {count > 1 && (
              <button type="button" className="lightbox-nav prev" onClick={() => go(-1)} aria-label={labels.previous}>
                ‹
              </button>
            )}
            {/* Keyed by photo so the previous image never lingers while the next one loads. */}
            <picture key={current.id} className="lightbox-picture">
              {current.mobileSrc && <source media={PHONE} srcSet={current.mobileSrc} />}
              <img className="lightbox-img" src={current.src} alt={current.alt} decoding="async" />
            </picture>
            {count > 1 && (
              <button type="button" className="lightbox-nav next" onClick={() => go(1)} aria-label={labels.next}>
                ›
              </button>
            )}
          </div>

          <div className="lightbox-caption">
            <p className="lightbox-desc">{current.alt}</p>
            {current.attribution && (
              <p className="lightbox-meta">
                {current.attribution}
                {current.source_url && (
                  <>
                    {' · '}
                    <a href={current.source_url} rel="noopener noreferrer" target="_blank">{labels.source}</a>
                  </>
                )}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
