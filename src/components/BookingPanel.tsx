import { fmtMoney, t, type Dict, type Lang } from '@/i18n';
import type { StayQuote } from '@/lib/calendar';
import { todayInBrazil } from '@/lib/bookings';

// ?booking=<code> values set by the checkout route, mapped to their message.
const MESSAGES: Record<string, keyof Dict> = {
  success: 'msgBookSuccess',
  cancelled: 'msgBookCancelled',
  'invalid-dates': 'msgBookInvalidDates',
  unavailable: 'msgBookUnavailable',
  'no-price': 'msgBookNoPrice',
  guest: 'msgBookGuest',
  error: 'msgBookError',
  'payments-off': 'msgBookPaymentsOff',
};

// Plain GET form to check dates, then a POST form to pay. Both work without JavaScript.
// The quote is computed on the server; the price charged is recomputed by the checkout route.
export function BookingPanel({
  lang,
  unitId,
  from,
  to,
  quote,
  bookingCode,
  paymentsEnabled,
}: {
  lang: Lang;
  unitId: number;
  from: string;
  to: string;
  quote: StayQuote | null;
  bookingCode?: string;
  paymentsEnabled: boolean;
}) {
  const d = t(lang);
  const today = todayInBrazil();
  const messageKey = bookingCode ? MESSAGES[bookingCode] : undefined;
  const payable = quote?.available === true && quote.totalCents != null && quote.nights > 0;

  return (
    <>
      {messageKey && (
        <p className={bookingCode === 'success' ? 'avail' : 'error'} role="status">{d[messageKey]}</p>
      )}
      <form method="get" className="book-form" aria-label={d.bookTitle}>
        <div className="search-field">
          <label htmlFor="b-from">{d.searchCheckIn}</label>
          <input id="b-from" name="from" type="date" min={today} defaultValue={from} required />
        </div>
        <div className="search-field">
          <label htmlFor="b-to">{d.searchCheckOut}</label>
          <input id="b-to" name="to" type="date" min={today} defaultValue={to} required />
        </div>
        <button type="submit" className="search-btn">{d.bookQuote}</button>
      </form>

      {quote && !quote.available && <p className="unavail">{d.unavailable}</p>}
      {quote?.available && quote.totalCents == null && <p className="error">{d.msgBookNoPrice}</p>}
      {payable && quote && (
        <>
          <p className="price">
            {d.searchTotal}: {fmtMoney(quote.totalCents!, lang)} · {quote.nights} {quote.nights === 1 ? d.searchNight : d.searchNights}
          </p>
          {paymentsEnabled ? (
            <form method="post" action="/api/bookings/checkout" className="book-form">
              <input type="hidden" name="lang" value={lang} />
              <input type="hidden" name="unitId" value={unitId} />
              <input type="hidden" name="from" value={from} />
              <input type="hidden" name="to" value={to} />
              <div className="search-field">
                <label htmlFor="b-name">{d.bookName}</label>
                <input id="b-name" name="name" type="text" autoComplete="name" maxLength={120} required />
              </div>
              <div className="search-field">
                <label htmlFor="b-email">{d.bookEmail}</label>
                <input id="b-email" name="email" type="email" autoComplete="email" maxLength={254} required />
              </div>
              <button type="submit" className="search-btn">{d.bookSubmit}</button>
            </form>
          ) : (
            <p className="muted">{d.bookPaymentsOff}</p>
          )}
        </>
      )}
    </>
  );
}
