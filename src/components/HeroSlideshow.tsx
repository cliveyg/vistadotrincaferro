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
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const count = slides.length;

  // Autoplay runs for everyone. Reduced motion only turns off the zoom (see CSS).
  useEffect(() => {
    if (paused || count < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [paused, count]);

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
      // Pause only for a real mouse. Touch devices fire hover events on tap, which would stop autoplay.
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setPaused(true); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPaused(false); }}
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
            <div
              className={`slide-img${s.src ? '' : ` placeholder-${i % 3}`}`}
              style={s.src ? { backgroundImage: `url(${s.src})` } : undefined}
              role="img"
              aria-label={s.alt}
            />
          </div>
        ))}
      </div>

      <div className="hero-content">{children}</div>
    </section>
  );
}
