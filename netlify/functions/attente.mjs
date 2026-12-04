// Liste d'attente « Me prévenir » : enregistre un email (et la date) pour prévenir du lancement.
// Rien d'autre n'est enregistré. La liste se consulte dans le tableau de bord privé (stats).
import { getStore } from '@netlify/blobs';
const EMAIL = /^[^@\s]{1,64}@[^@\s]{1,200}\.[^@\s]{2,20}$/;
export default async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  let email = '';
  try { email = String((await req.json()).email || '').trim().toLowerCase(); } catch (e) {}
  if (!EMAIL.test(email)) return new Response(null, { status: 400 });
  const store = getStore({ name: 'attente', consistency: 'strong' });
  if (!(await store.get(email))) {
    const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    await store.setJSON(email, { jour });
  }
  return new Response(null, { status: 204 });
};
