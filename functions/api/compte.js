// Compteur anonyme (Cloudflare Pages) : +1 pour « page vue » ou « PDF créé », par outil et par jour.
// Aucune adresse IP, aucun identifiant, aucun contenu saisi n'est enregistré.
// Nécessite une liaison KV nommée STATS (réglages du projet Cloudflare Pages).
const OK = /^[a-z0-9-]{1,30}$/;
export async function onRequest({ request, env }) {
  const u = new URL(request.url), t = u.searchParams.get('t'), p0 = u.searchParams.get('p') || 'accueil';
  if (!env.STATS || (t !== 'page' && t !== 'pdf')) return new Response(null, { status: 204 });
  const p = OK.test(p0) ? p0 : 'autre';
  const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const d = (await env.STATS.get(jour, { type: 'json' })) || { page: {}, pdf: {} };
  d[t][p] = (d[t][p] || 0) + 1;
  await env.STATS.put(jour, JSON.stringify(d));
  return new Response(null, { status: 204 });
}
