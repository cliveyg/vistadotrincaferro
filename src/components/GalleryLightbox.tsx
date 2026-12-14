'use client';

import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { wrapIndex } from '@/lib/gallery-nav';

export type LightboxPhoto = {
  id: number;
  src: string;
  alt: string;
  width: number | null;
  height: number | null;
  attribution: string | null;
  source_url: string | null;
};

export type LightboxLabels = { close: string; previous: string; next: string; source: string };

const SWIPE_PX = 40;

export function GalleryLightbox({ photos, labels }: { photos: LightboxPhoto[]; labels: LightboxLabels }) {
  const [open, setOpen] = useState<number | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const closeBtn = useRef<HTMLButtonElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const count = photos.length;
  const isOpen = open !== null;

  // Keyboard, scroll lock and focus. Focus goes back to the thumbnail that opened the lightbox.
  useEffect(() => {
    if (!isOpen) return;
    const step = (dir: 1 | -1) => setOpen((i) => (i === null ? i : wrapIndex(i, dir, count)));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      else if (e.key === 'ArrowRight' && count > 1) step(1);
      else if (e.key === 'ArrowLeft' && count > 1) step(-1);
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
      new Image().src = photos[wrapIndex(open, dir, count)].src;
    }
  }, [open, count, photos]);

  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || open === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (count > 1 && Math.abs(dx) > SWIPE_PX) {
      setOpen(wrapIndex(open, dx < 0 ? 1 : -1, count));
    }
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
                src={p.src}
                alt={p.alt}
                width={p.width ?? undefined}
                height={p.height ?? undefined}
                loading="lazy"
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
          <button
            ref={closeBtn}
            type="button"
            className="lightbox-close"
            onClick={() => setOpen(null)}
            aria-label={labels.close}
          >
            ×
          </button>
          {count > 1 && (
            <button
              type="button"
              className="lightbox-nav prev"
              onClick={() => setOpen(wrapIndex(open, -1, count))}
              aria-label={labels.previous}
            >
              ‹
            </button>
          )}
          <figure className="lightbox-figure">
            <img className="lightbox-img" src={current.src} alt={current.alt} />
            <figcaption className="lightbox-caption">
              <p className="lightbox-desc">{current.alt}</p>
              {(current.attribution || count > 1) && (
                <p className="lightbox-meta">
                  {count > 1 && <span>{open + 1} / {count}</span>}
                  {current.attribution && (
                    <span>
                      {current.attribution}
                      {current.source_url && (
                        <>
                          {' · '}
                          <a href={current.source_url} rel="noopener noreferrer" target="_blank">{labels.source}</a>
                        </>
                      )}
                    </span>
                  )}
                </p>
              )}
            </figcaption>
          </figure>
          {count > 1 && (
            <button
              type="button"
              className="lightbox-nav next"
              onClick={() => setOpen(wrapIndex(open, 1, count))}
              aria-label={labels.next}
            >
              ›
            </button>
          )}
        </div>
      )}
    </>
  );
}
