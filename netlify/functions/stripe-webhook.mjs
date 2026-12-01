import crypto from 'node:crypto';
import { stripeEvent } from './lib/abo.mjs';
export default async (req) => {
  const body = await req.text(), sig = req.headers.get('stripe-signature') || '', sec = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sec) return new Response('non configuré', { status: 503 });
  const parts = Object.fromEntries(sig.split(',').map(kv => kv.split('=')));
  const good = crypto.createHmac('sha256', sec).update(parts.t + '.' + body).digest('hex');
  if (!parts.v1 || parts.v1.length !== good.length || !crypto.timingSafeEqual(Buffer.from(parts.v1), Buffer.from(good)) || Math.abs(Date.now() / 1000 - +parts.t) > 300)
    return new Response('signature invalide', { status: 400 });
  await stripeEvent(JSON.parse(body));
  return new Response('ok');
};
