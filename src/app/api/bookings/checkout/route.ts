import { NextResponse } from 'next/server';
import { isLang, localHref, type Lang } from '@/i18n';
import { getUnitById, unitName, unitPath } from '@/lib/calendar';
import { attachSession, cancelHold, holdStay, isValidGuest } from '@/lib/bookings';
import { getStripe, publicBaseUrl } from '@/lib/stripe';

const STRIPE_LOCALE = { pt: 'pt-BR', en: 'en', fr: 'fr', es: 'es' } as const;

// Stripe requires checkout sessions to last at least 30 minutes.
const SESSION_SECONDS = 30 * 60;

// Form posts from the unit page. Errors and the outcome are returned to that page as ?booking=<code>.
export async function POST(req: Request) {
  const form = await req.formData();
  const rawLang = String(form.get('lang') ?? '');
  const lang: Lang = isLang(rawLang) ? rawLang : 'pt';
  const unitId = Number(form.get('unitId'));
  const from = String(form.get('from') ?? '');
  const to = String(form.get('to') ?? '');
  const name = String(form.get('name') ?? '').trim();
  const email = String(form.get('email') ?? '').trim();

  const base = publicBaseUrl(req);
  const unit = Number.isInteger(unitId) ? await getUnitById(unitId) : null;
  const pagePath = unit ? localHref(lang, unitPath(unit, lang)) : localHref(lang);
  const pageUrl = (code: string) => {
    const qs = new URLSearchParams({ booking: code });
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    return new URL(`${pagePath}?${qs}`, base);
  };

  if (!unit) return NextResponse.redirect(pageUrl('error'), 303);
  const stripe = getStripe();
  if (!stripe) return NextResponse.redirect(pageUrl('payments-off'), 303);
  if (!isValidGuest(name, email)) return NextResponse.redirect(pageUrl('guest'), 303);

  const hold = await holdStay(unit, from, to, { name, email });
  if (!hold.ok) return NextResponse.redirect(pageUrl(hold.reason), 303);

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      locale: STRIPE_LOCALE[lang],
      customer_email: email,
      client_reference_id: String(hold.bookingId),
      metadata: { booking_id: String(hold.bookingId) },
      expires_at: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'brl',
            unit_amount: hold.amountCents,
            product_data: { name: `${unitName(unit, lang)} · ${from} → ${to}` },
          },
        },
      ],
      success_url: pageUrl('success').toString(),
      cancel_url: pageUrl('cancelled').toString(),
    });
    if (!session.url) throw new Error('Stripe returned no checkout URL');
    await attachSession(hold.bookingId, session.id);
    return NextResponse.redirect(session.url, 303);
  } catch (err) {
    console.error('Stripe checkout failed', err);
    await cancelHold(hold.bookingId);
    return NextResponse.redirect(pageUrl('error'), 303);
  }
}
