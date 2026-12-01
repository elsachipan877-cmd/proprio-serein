// Compteur anonyme : +1 pour « page vue » ou « PDF créé », par outil et par jour.
// Aucune adresse IP, aucun identifiant, aucun contenu saisi n'est enregistré.
import { getStore } from '@netlify/blobs';
const OK = /^[a-z0-9-]{1,30}$/;
export default async (req) => {
  const u = new URL(req.url), t = u.searchParams.get('t'), p0 = u.searchParams.get('p') || 'accueil';
  if (t !== 'page' && t !== 'pdf') return new Response(null, { status: 204 });
  const p = OK.test(p0) ? p0 : 'autre';
  const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const store = getStore({ name: 'stats', consistency: 'strong' });
  const d = (await store.get(jour, { type: 'json' })) || { page: {}, pdf: {} };
  d[t][p] = (d[t][p] || 0) + 1;
  await store.setJSON(jour, d);
  return new Response(null, { status: 204 });
};
