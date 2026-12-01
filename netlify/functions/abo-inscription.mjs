import { valider, nouveau, emailBienvenue } from './lib/abo.mjs';
import { db, json } from './lib/util.mjs';
export default async (req) => {
  if (req.method !== 'POST') return json({ erreur: 'POST attendu' }, 405);
  let x; try { x = await req.json(); } catch { return json({ erreur: 'Données illisibles' }, 400); }
  if (x.siteweb) return json({ ok: true }); // piège à robots
  const e = valider(x);
  if (e.length) return json({ erreur: 'Il manque : ' + e.join(', ') + '.' }, 422);
  const sub = nouveau(x);
  await db.set(sub.id, sub);
  await emailBienvenue(sub);
  return json({ ok: true, message: 'Un email de confirmation vient de vous être envoyé.' });
};
