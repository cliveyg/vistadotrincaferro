'use client';

import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from 'react';

export type Slide = { src?: string; alt: string };

const INTERVAL_MS = 5000;
const SWIPE_PX = 40;

// Without `src`, a slide shows a warm gradient placeholder until real photos are uploaded.
export function HeroSlideshow({
  slides,
  children,
}: {
  slides: Slide[];
  children: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const count = slides.length;

  // Each photo starts a fresh 5s timer, so the cycle restarts itself and loops back to the first photo.
  useEffect(() => {
    if (count < 2) return;
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => window.clearTimeout(id);
  }, [index, count]);

  const onTouchEnd = (e: TouchEvent<HTMLElement>) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (count > 1 && Math.abs(dx) > SWIPE_PX) {
      setIndex((i) => ((i + (dx < 0 ? 1 : -1)) % count + count) % count);
    }
  };

  return (
    <section
      className="hero"
      aria-roledescription="carousel"
      onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
      onTouchEnd={onTouchEnd}
    >
      <div className="slides">
        {slides.map((s, i) => (
          <div
            key={i}
            className={`slide${i === index ? ' active' : ''}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} / ${count}`}
            aria-hidden={i !== index}
          >
            <div className={`slide-img${s.src ? '' : ` placeholder-${i % 3}`}`}>
              {s.src && (
                <>
                  <img className="slide-blur" src={s.src} alt="" aria-hidden="true" decoding="async" />
                  <img className="slide-photo" src={s.src} alt={s.alt} decoding="async" />
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="hero-content">{children}</div>
    </section>
  );
}
