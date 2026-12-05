// Suggestions « Il vous manque un document ? » (Cloudflare Pages).
// Enregistre le texte (600 caractères max) et l'email facultatif dans le KV STATS, clés « suggestion:<date>-<aléa> ».
const EMAIL = /^[^@\s]{1,64}@[^@\s]{1,200}\.[^@\s]{2,20}$/;
export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (!env.STATS) return new Response(null, { status: 503 });
  let texte = '', email = '';
  try { const b = await request.json(); texte = String(b.texte || '').trim().slice(0, 600); email = String(b.email || '').trim().toLowerCase(); } catch (e) {}
  if (texte.length < 3) return new Response(null, { status: 400 });
  if (email && !EMAIL.test(email)) return new Response(null, { status: 400 });
  const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const key = 'suggestion:' + new Date().toISOString() + '-' + Math.random().toString(36).slice(2, 8);
  await env.STATS.put(key, JSON.stringify({ jour, texte, email }), { expirationTtl: 60 * 60 * 24 * 365 });
  return new Response(null, { status: 204 });
}
