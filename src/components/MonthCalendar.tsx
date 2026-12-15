import Link from 'next/link';
import { INTL_LOCALE, fmtMoney, t, type Lang } from '@/i18n';
import type { DayCell } from '@/lib/calendar';

type Props = {
  lang: Lang;
  year: number;
  month: number;
  cells: DayCell[];
  hrefFor: (year: number, month: number) => string;
  /** Staff calendars show booked days separately. The public calendar shows them as unavailable. */
  admin?: boolean;
};

export function MonthCalendar({ lang, year, month, cells, hrefFor, admin = false }: Props) {
  const d = t(lang);
  const locale = INTL_LOCALE[lang];
  const fmt = (opts: Intl.DateTimeFormatOptions, date: Date) =>
    new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...opts }).format(date);

  const first = new Date(Date.UTC(year, month - 1, 1));
  const label = fmt({ month: 'long', year: 'numeric' }, first);
  // 2024-01-07 was a Sunday, so the header starts on Sunday.
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    fmt({ weekday: 'short' }, new Date(Date.UTC(2024, 0, 7 + i))),
  );
  const offset = first.getUTCDay();
  const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };

  return (
    <section className="calendar" aria-labelledby="calendar-title">
      <div className="cal-nav">
        <Link href={hrefFor(prev.year, prev.month)} rel="prev">‹ {d.previous}</Link>
        <h2 id="calendar-title">{label}</h2>
        <Link href={hrefFor(next.year, next.month)} rel="next">{d.next} ›</Link>
      </div>

      <div className="cal-grid" role="grid" aria-label={label}>
        {weekdays.map((w) => (
          <div key={w} className="cal-weekday" role="columnheader">{w}</div>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <div key={`blank-${i}`} className="cal-cell blank" aria-hidden="true" />
        ))}
        {cells.map((c) => {
          const dayNum = Number(c.day.slice(8));
          const showBooked = admin && c.status === 'booked';
          const status = c.status === 'available' ? d.available : showBooked ? d.booked : d.unavailable;
          const price = c.priceCents != null ? fmtMoney(c.priceCents, lang) : '—';
          const cssClass = c.status === 'available' ? 'open' : showBooked ? 'booked' : 'closed';
          return (
            <div
              key={c.day}
              role="gridcell"
              className={`cal-cell ${cssClass}`}
              aria-label={`${dayNum}: ${status}, ${price}`}
            >
              <span className="cal-num">{dayNum}</span>
              <span className="cal-price">{price}</span>
            </div>
          );
        })}
      </div>

      <p className="legend muted">
        <span className="swatch open" /> {d.available} · <span className="swatch closed" /> {d.unavailable}
        {admin && <> · <span className="swatch booked" /> {d.booked}</>} · {d.pricePerNight}
      </p>
    </section>
  );
}
