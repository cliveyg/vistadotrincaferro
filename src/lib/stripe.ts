import Stripe from 'stripe';

let client: Stripe | undefined;

/** Null when STRIPE_SECRET_KEY is not set, so the site still works without online payments. */
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key);
  return client;
}

/** Public origin for redirects. PUBLIC_BASE_URL is set in production, where the app sits behind a proxy. */
export function publicBaseUrl(req: Request): string {
  return process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') || new URL(req.url).origin;
}
