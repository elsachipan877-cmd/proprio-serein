// Liste d'attente « Me prévenir » (Cloudflare Pages) : enregistre un email (et la date) pour prévenir du lancement.
// Utilise la même liaison KV STATS, avec des clés « attente:<email> ».
const EMAIL = /^[^@\s]{1,64}@[^@\s]{1,200}\.[^@\s]{2,20}$/;
export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (!env.STATS) return new Response(null, { status: 503 });
  let email = '';
  try { email = String((await request.json()).email || '').trim().toLowerCase(); } catch (e) {}
  if (!EMAIL.test(email)) return new Response(null, { status: 400 });
  const key = 'attente:' + email;
  if (!(await env.STATS.get(key))) {
    const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    await env.STATS.put(key, JSON.stringify({ jour }));
  }
  return new Response(null, { status: 204 });
}
