import type Stripe from 'stripe';
import { getStripe } from '@/lib/stripe';
import { markPaid, releaseHoldBySession } from '@/lib/bookings';

// Stripe calls this endpoint. The signature check uses the raw body, so the body is read as text.
export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return new Response('Payments not configured', { status: 503 });

  const signature = req.headers.get('stripe-signature');
  if (!signature) return new Response('Missing signature', { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await req.text(), signature, secret);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }

  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.payment_status !== 'paid') return new Response('Waiting for payment', { status: 200 });
    const outcome = await markPaid(session.id, session.amount_total);
    if (outcome === 'confirmed' || outcome === 'already-confirmed') return new Response('ok', { status: 200 });

    // The dates can no longer be sold to this guest, so refund. The idempotency key makes retries safe.
    const paymentIntent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
    if (!paymentIntent) throw new Error(`No payment intent for session ${session.id}`);
    await stripe.refunds.create({ payment_intent: paymentIntent }, { idempotencyKey: `refund-${session.id}` });
    await releaseHoldBySession(session.id);
    return new Response('refunded', { status: 200 });
  }

  if (event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed') {
    const session = event.data.object as Stripe.Checkout.Session;
    await releaseHoldBySession(session.id);
  }

  return new Response('ok', { status: 200 });
}
