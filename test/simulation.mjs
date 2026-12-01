// Simulation complète, sans réseau : stockage en mémoire, emails capturés.
process.env.ABO_STORE = 'memory'; process.env.ABO_MAIL = 'dry'; process.env.ABO_BETA = '1';
process.env.ABO_SECRET = 'test-secret-0123456789-abcdefghijklmnop'; process.env.URL = 'https://proprioserein.fr';
process.env.ABO_ROOT = new URL('..', import.meta.url).pathname;
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { db, outbox, verify } = await import('../netlify/functions/lib/util.mjs');
const abo = await import('../netlify/functions/lib/abo.mjs');
const inscription = (await import('../netlify/functions/abo-inscription.mjs')).default;
const actionFn = (await import('../netlify/functions/abo-action.mjs')).default;

const post = o => inscription(new Request('https://x/', { method: 'POST', body: JSON.stringify(o) }));
const lienDe = (txt, mot) => { const l = txt.split('\n'); const i = l.findIndex(x => x.includes(mot)); return l.slice(i).find(x => x.startsWith('https://')); };
const tok = u => new URL(u).searchParams.get('t');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };

// 1. Refus si l'accord du locataire manque
let r = await post({ bailleur: { nom: 'Marie Lefèvre', adr: '8 av. Foch, Lyon', email: 'marie@ex.fr' }, locataire: { nom: 'Karim Benali', email: 'karim@ex.fr' }, logement: { adr: '12 rue des Lilas\n69003 Lyon' }, loyer: '650', charges: '50', jour: 5 });
t('refus sans accord du locataire', () => { assert.equal(r.status, 422); });
const j0 = await r.json(); assert.match(j0.erreur, /article 21/);

// 2. Inscription valide
r = await post({ bailleur: { nom: 'Marie Lefèvre', adr: '8 avenue Foch\n69006 Lyon', email: 'marie@ex.fr', lieu: 'Lyon' }, locataire: { nom: 'Karim Benali', email: 'karim@ex.fr', accordEmail: true }, logement: { adr: '12 rue des Lilas\n69003 Lyon' }, loyer: '650', charges: '50', jour: 5, delai: 3, mode: 'confirm', bail: { revision: true, dateRev: '02-01', tri: '3', zone: 'm', dpe: 'D' }, chargesMois: 4 });
t('inscription acceptée', () => assert.equal(r.status, 200));
const bienvenue = outbox.at(-1);
t('email de confirmation au bailleur', () => { assert.equal(bienvenue.to, 'marie@ex.fr'); assert.match(bienvenue.text, /abo-action\?t=/); });

// 3. Clic de confirmation → actif (mode bêta)
let res = await actionFn(new Request(lienDe(bienvenue.text, 'confirmez')));
const [id] = await db.list(); let sub = await db.get(id);
t('abonnement actif après confirmation', () => assert.equal(sub.statut, 'actif'));

// 4. Jours qui passent : du 1er décembre 2026 au 28 février 2027
const jours = []; for (let d = new Date('2026-12-01T12:00:00Z'); d <= new Date('2027-02-28T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) jours.push(d.toISOString().slice(0, 10));
const log = [];
for (const day of jours) {
  const n0 = outbox.length; const f = await abo.quotidien(day);
  if (f.length) log.push(day + ' ' + f.map(x => x.t).join(','));
  // Le bailleur répond aux emails "loyer reçu ?"
  for (const m of outbox.slice(n0)) {
    if (/l’avez-vous reçu/.test(m.subject)) {
      if (day.startsWith('2026-12')) await abo.action(verify(tok(lienDe(m.text, 'Oui, en entier'))), {}, day);
      if (day.startsWith('2027-01')) await abo.action(verify(tok(lienDe(m.text, 'En partie'))), { montant: '400' }, day);
      // février : le bailleur ne répond pas → rappel
    }
  }
}
console.log(log.join('\n'));
sub = await db.get(id);
t('décembre : quittance envoyée au locataire avec copie', () => { const m = outbox.find(x => x.subject === 'Quittance de loyer – décembre 2026'); assert.ok(m); assert.equal(m.to, 'karim@ex.fr'); assert.equal(m.cc, 'marie@ex.fr'); assert.equal(m.attachments[0].name, 'quittance-2026-12-karim-benali.pdf'); });
t('janvier : reçu partiel de 400 €', () => { assert.equal(sub.historique['2027-01'].etat, 'partiel'); assert.ok(outbox.find(x => x.subject === 'Reçu de paiement – janvier 2027')); });
t('février : rappel après 5 jours sans réponse', () => assert.ok(log.some(l => l.startsWith('2027-02-13') && l.includes('rappel-loyer'))));
t('révision : rappel 30 jours avant le 1er février avec lettre', () => { const m = outbox.find(x => /^Révision du loyer le/.test(x.subject)); assert.ok(m, 'pas de mail révision'); assert.ok(log.some(l => l.startsWith('2027-01-02') && l.includes('revision'))); assert.match(m.attachments[0].name, /revision-loyer-2027-02-01/); console.log('   ', m.subject); });
t('pas de doublon de quittance', () => assert.equal(outbox.filter(x => x.subject === 'Quittance de loyer – décembre 2026').length, 1));

// 5. Impayé + suivi à 7 jours (mars, simulé)
await abo.quotidien('2027-03-08');
let m = outbox.at(-1); await abo.action(verify(tok(lienDe(m.text, 'Non, pas encore'))), {}, '2027-03-08');
const f = await abo.quotidien('2027-03-15');
t('impayé : suivi 7 jours après avec lien mise en demeure', () => { assert.ok(f.some(x => x.t === 'suivi-impaye')); assert.match(outbox.at(-1).text, /#relance/); });

// 6. Nouveau loyer après révision, puis résiliation
const mr = outbox.find(x => /^Révision du loyer le/.test(x.subject));
const pNL = verify(tok(lienDe(mr.text, 'prochaines quittances')));
let a = await abo.action(pNL, {}, '2027-01-10');
t('nouveau loyer refusé avant la date', () => assert.equal(a.titre, 'Pas encore'));
a = await abo.action(pNL, {}, '2027-02-01'); sub = await db.get(id);
t('nouveau loyer appliqué à la date', () => assert.equal(sub.loyer, pNL.v));
const pR = verify(tok(lienDe(bienvenue.text, 'arrêter')));
await abo.action(pR, { ok: '1' }, '2027-03-20'); sub = await db.get(id);
t('résiliation', () => assert.equal(sub.statut, 'resilie'));
const n = outbox.length; await abo.quotidien('2027-04-08');
t('plus aucun envoi après résiliation', () => assert.equal(outbox.length, n));

// 7. Lien falsifié
res = await actionFn(new Request('https://x/?t=' + tok(lienDe(bienvenue.text, 'confirmez')).slice(0, -3) + 'abc'));
t('lien falsifié refusé', () => assert.equal(res.status, 410));

// PDF d'exemple pour contrôle visuel
const q = abo.quittance(sub, 2026, 11, { dateDoc: '2026-12-08' }); fs.writeFileSync('/tmp/abo-quittance.pdf', q.content);
console.log(`\n${ok} vérifications OK`);
