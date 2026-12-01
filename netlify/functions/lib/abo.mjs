// Proprio Serein+ : logique de l'abonnement (envois automatiques).
import { core, pdfBuffer } from './core.mjs';
import { db, sign, sendMail, SITE, todayParis, newId, esc } from './util.mjs';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const num = v => parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')) || 0;
const reEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const lastDay = (y, m) => new Date(y, m + 1, 0).getDate();
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// ---------- Inscription ----------
export function valider(x) {
  const e = [];
  if (!x?.bailleur?.nom) e.push('Votre nom');
  if (!x?.bailleur?.adr) e.push('Votre adresse');
  if (!reEmail.test(x?.bailleur?.email || '')) e.push('Votre email');
  if (!x?.locataire?.nom) e.push('Le nom du locataire');
  if (!reEmail.test(x?.locataire?.email || '')) e.push('L’email du locataire');
  if (!x?.locataire?.accordEmail) e.push('L’accord du locataire pour recevoir ses quittances par email (obligatoire, article 21 de la loi du 6 juillet 1989)');
  if (!x?.logement?.adr) e.push('L’adresse du logement');
  if (!(num(x?.loyer) > 0)) e.push('Le loyer hors charges');
  const j = +x?.jour; if (!(j >= 1 && j <= 28)) e.push('Le jour de paiement (1 à 28)');
  if (x?.bail?.revision && !/^\d{2}-\d{2}$/.test(x.bail.dateRev || '')) e.push('La date de révision du loyer (jour et mois)');
  return e;
}
export function nouveau(x) {
  return {
    id: newId(), statut: 'attente_email', creeLe: new Date().toISOString(),
    bailleur: { nom: x.bailleur.nom.trim(), adr: x.bailleur.adr.trim(), email: x.bailleur.email.trim().toLowerCase(), lieu: (x.bailleur.lieu || '').trim() },
    locataire: { nom: x.locataire.nom.trim(), email: x.locataire.email.trim().toLowerCase(), accordEmail: true, accordLe: new Date().toISOString() },
    logement: { adr: x.logement.adr.trim() },
    loyer: num(x.loyer), charges: num(x.charges), jour: +x.jour, delai: Math.min(10, Math.max(0, +(x.delai ?? 3))),
    mode: x.mode === 'auto' ? 'auto' : 'confirm',
    bail: { revision: !!x?.bail?.revision, dateRev: x?.bail?.dateRev || '', tri: String(x?.bail?.tri || '2'), zone: x?.bail?.zone || 'm', dpe: x?.bail?.dpe || '' },
    chargesMois: Math.min(12, Math.max(1, +(x.chargesMois || 4))),
    historique: {}, journal: []
  };
}
const lien = (sub, a, extra = {}, ttl = 45) => `${SITE()}/.netlify/functions/abo-action?t=${encodeURIComponent(sign({ id: sub.id, a, ...extra }, ttl))}`;

// ---------- Documents ----------
function sQuittance(sub, y, m, o = {}) {
  return {
    bNom: sub.bailleur.nom, bAdr: sub.bailleur.adr, lNom: sub.locataire.nom, lAdr: sub.logement.adr,
    mois: String(m), annee: String(y), loyer: String(sub.loyer), charges: String(sub.charges),
    datePay: o.datePay || '', lieu: sub.bailleur.lieu || '', dateDoc: o.dateDoc, partiel: !!o.partiel, recu: o.recu != null ? String(o.recu) : ''
  };
}
export function quittance(sub, y, m, o = {}) {
  const { Q, jsPDF } = core();
  const M = Q.model(sQuittance(sub, y, m, o));
  return { M, file: M.file, content: pdfBuffer(Q.pdf(jsPDF, M, '')) };
}
export async function envoyerQuittance(sub, y, m, o = {}) {
  const q = quittance(sub, y, m, o), per = `${MOIS[m]} ${y}`, part = !!o.partiel;
  await sendMail({
    to: sub.locataire.email, cc: sub.bailleur.email, replyTo: sub.bailleur.email,
    subject: `${part ? 'Reçu de paiement' : 'Quittance de loyer'} – ${per}`,
    text: `Bonjour,\n\nVeuillez trouver ci-joint ${part ? 'le reçu de votre paiement partiel' : 'votre quittance de loyer'} pour ${per}.\n\nCordialement,\n${sub.bailleur.nom}\n\n—\nEnvoyé pour ${sub.bailleur.nom} par Proprio Serein. Pour toute question, répondez simplement à cet email : il arrivera chez votre bailleur.`,
    attachments: [{ name: q.file, content: q.content }]
  });
  sub.historique[`${y}-${String(m + 1).padStart(2, '0')}`] = { etat: part ? 'partiel' : 'paye', recu: part ? num(o.recu) : q.M.total, le: o.dateDoc };
  sub.journal.push({ le: o.dateDoc, quoi: `${part ? 'Reçu partiel' : 'Quittance'} ${per} envoyé(e) à ${sub.locataire.email}` });
  return q;
}

// ---------- Tâches du jour ----------
export async function quotidien(today = todayParis()) {
  const ids = await db.list(), faits = [];
  for (const id of ids) {
    const sub = await db.get(id);
    if (!sub || sub.statut !== 'actif') continue;
    const r = await tachesAbonne(sub, today);
    if (r.length) { await db.set(id, sub); faits.push(...r.map(t => ({ id, t }))); }
  }
  return faits;
}
export async function tachesAbonne(sub, today) {
  const [Y, Mo, D] = today.split('-').map(Number), y = Y, m = Mo - 1, out = [];
  const cle = `${y}-${String(m + 1).padStart(2, '0')}`, per = `${MOIS[m]} ${y}`;
  const jourDemande = Math.min(sub.jour + sub.delai, lastDay(y, m));
  // 1. Le loyer du mois
  if (D === jourDemande && !sub.historique[cle]) {
    if (sub.mode === 'auto') {
      await envoyerQuittance(sub, y, m, { dateDoc: today, datePay: '' });
      out.push('quittance-auto');
    } else {
      sub.historique[cle] = { etat: 'demande', le: today };
      await sendMail({
        to: sub.bailleur.email,
        subject: `Loyer de ${per} : l’avez-vous reçu ?`,
        text: `Bonjour ${sub.bailleur.nom},\n\nLe loyer de ${per} de ${sub.locataire.nom} (${eur(sub.loyer + sub.charges)}) était attendu le ${sub.jour}.\n\nL’avez-vous reçu ? Un clic suffit :\n\n✅ Oui, en entier : la quittance part chez votre locataire\n${lien(sub, 'paye', { k: cle })}\n\n🟡 En partie : on envoie un reçu du montant reçu\n${lien(sub, 'partiel', { k: cle })}\n\n🔴 Non, pas encore : on vous aide à relancer\n${lien(sub, 'impaye', { k: cle })}\n\nProprio Serein`
      });
      out.push('demande-loyer');
    }
  }
  // 2. Relance du bailleur si toujours pas de réponse 5 jours après
  const h = sub.historique[cle];
  if (h && h.etat === 'demande' && today === addDays(h.le, 5)) {
    await sendMail({ to: sub.bailleur.email, subject: `Rappel : loyer de ${per}`, text: `Bonjour,\n\nVous ne nous avez pas encore dit si le loyer de ${per} est arrivé.\n\nOui : ${lien(sub, 'paye', { k: cle })}\nEn partie : ${lien(sub, 'partiel', { k: cle })}\nNon : ${lien(sub, 'impaye', { k: cle })}\n\nProprio Serein` });
    out.push('rappel-loyer');
  }
  // 3. Suivi d'impayé : 7 jours après, proposer la mise en demeure
  if (h && h.etat === 'impaye' && today === addDays(h.depuis, 7)) {
    await sendMail({ to: sub.bailleur.email, subject: `Loyer de ${per} toujours impayé ?`, text: `Bonjour,\n\nSi le loyer de ${per} n’est toujours pas arrivé, l’étape suivante est la mise en demeure en recommandé. La lettre est prête en 1 minute ici : ${SITE()}/#relance\n\nSi l’argent est arrivé entre-temps : ${lien(sub, 'paye', { k: cle })}\n\nBesoin d’un conseil gratuit ? SOS Loyers impayés : 0 805 16 00 75.\n\nProprio Serein` });
    out.push('suivi-impaye');
  }
  // 4. Révision annuelle : 30 jours avant la date prévue au bail, calcul + lettre prête
  if (sub.bail.revision && sub.bail.dateRev) {
    let dr = `${y}-${sub.bail.dateRev}`; if (dr < today) dr = `${y + 1}-${sub.bail.dateRev}`;
    if (addDays(dr, -30) === today) { await rappelRevision(sub, dr, today); out.push('revision'); }
  }
  // 5. Régularisation des charges (le 1er du mois choisi)
  if (D === 1 && m + 1 === sub.chargesMois && sub.charges > 0) {
    await sendMail({ to: sub.bailleur.email, subject: 'C’est le moment de régulariser les charges', text: `Bonjour,\n\nUne fois par an, comparez les provisions versées par ${sub.locataire.nom} (${eur(sub.charges)} par mois) avec les dépenses réelles (relevé annuel du syndic). Envoyez le décompte un mois avant de réclamer ou de rembourser le solde.\n\nL’outil calcule tout : ${SITE()}/#charges\n\nProprio Serein` });
    out.push('charges');
  }
  // 6. Déclaration d'occupation (avant le 1er juillet)
  if (m === 5 && D === 1) {
    await sendMail({ to: sub.bailleur.email, subject: 'Avant le 1er juillet : déclaration d’occupation', text: `Bonjour,\n\nSi votre locataire a changé depuis l’an dernier, vous devez le déclarer sur impots.gouv.fr (Gérer mes biens immobiliers) avant le 1er juillet. Sinon, rien à faire.\n\nProprio Serein` });
    out.push('occupation');
  }
  return out;
}
async function rappelRevision(sub, dateRev, today) {
  const { Q, jsPDF } = core();
  const R = { clause: true, loyer: String(sub.loyer), tri: sub.bail.tri, date: dateRev, zone: sub.bail.zone, dpe: sub.bail.dpe, dateL: today };
  const r = Q.revision(R);
  if (!r.ok) {
    await sendMail({ to: sub.bailleur.email, subject: 'Révision du loyer : à vérifier', text: `Bonjour,\n\nLa révision de votre loyer est prévue le ${Q.dLong(dateRev)}. ${r.titre ? r.titre + ' : ' : ''}${r.txt || ''}\n\nVérifiez ici : ${SITE()}/#revision\n\nProprio Serein` });
    return;
  }
  const S = { bNom: sub.bailleur.nom, bAdr: sub.bailleur.adr, lNom: sub.locataire.nom, lAdr: sub.logement.adr, lieu: sub.bailleur.lieu, charges: String(sub.charges) };
  const L = Q.lettreRevision(S, R, r);
  await sendMail({
    to: sub.bailleur.email,
    subject: `Révision du loyer le ${Q.dLong(dateRev)} : ${Q.eur(r.nouveau)} au lieu de ${Q.eur(sub.loyer)}`,
    text: `Bonjour,\n\nLa révision annuelle de votre loyer est prévue le ${Q.dLong(dateRev)}.\nAvec le dernier indice officiel (Insee), le loyer hors charges peut passer de ${Q.eur(sub.loyer)} à ${Q.eur(r.nouveau)}.\n\nLa lettre pour votre locataire est jointe : relisez-la, signez-la et envoyez-la. Quand la hausse s’applique, dites-le-nous et les prochaines quittances seront mises à jour :\n${lien(sub, 'nouveau-loyer', { v: r.nouveau, des: dateRev }, 120)}\n\nVous pouvez aussi décider de ne pas augmenter le loyer : dans ce cas, ne faites rien.\n\nProprio Serein`,
    attachments: [{ name: `revision-loyer-${dateRev}.pdf`, content: pdfBuffer(Q.pdfLettre(jsPDF, L, '')) }]
  });
}
function eur(n) { return core().Q.eur(n); }

// ---------- Actions depuis les liens des emails ----------
export async function action(p, query = {}, today = todayParis()) {
  const sub = await db.get(p.id);
  if (!sub) return { titre: 'Lien inconnu', html: '<p>Cet abonnement n’existe plus.</p>' };
  const [y, mm] = (p.k || today.slice(0, 7)).split('-').map(Number), m = mm - 1, per = `${MOIS[m]} ${y}`;
  switch (p.a) {
    case 'verif': {
      sub.emailVerifie = true;
      if (sub.statut === 'attente_email') sub.statut = process.env.ABO_BETA === '1' ? 'actif' : 'attente_paiement';
      await db.set(sub.id, sub);
      if (sub.statut === 'attente_paiement') return { redirect: await checkout(sub) };
      return { titre: 'C’est parti !', html: `<p>Votre abonnement est actif. Le ${sub.jour + sub.delai} de chaque mois, ${sub.mode === 'auto' ? 'la quittance partira automatiquement chez votre locataire' : 'nous vous demanderons si le loyer est arrivé, puis la quittance partira en un clic'}.</p>` };
    }
    case 'paye': {
      if (sub.historique[p.k]?.etat === 'paye') return { titre: 'Déjà envoyée', html: `<p>La quittance de ${per} a déjà été envoyée.</p>` };
      await envoyerQuittance(sub, y, m, { dateDoc: today, datePay: query.date || '' });
      await db.set(sub.id, sub);
      return { titre: 'Quittance envoyée', html: `<p>La quittance de ${per} est partie chez ${esc(sub.locataire.email)}. Vous en avez reçu une copie.</p>` };
    }
    case 'partiel': {
      const v = num(query.montant);
      if (!(v > 0)) return { titre: 'Combien avez-vous reçu ?', html: `<form method="get"><input type="hidden" name="t" value="${esc(query.t || '')}"><p><label>Montant reçu pour ${per} (€)<br><input name="montant" inputmode="decimal" required style="font-size:18px;padding:8px;margin-top:6px"></label></p><button style="font-size:17px;padding:10px 18px;background:#1d3aa6;color:#fff;border:0;border-radius:10px">Envoyer le reçu</button></form>` };
      await envoyerQuittance(sub, y, m, { dateDoc: today, partiel: true, recu: v });
      sub.historique[p.k].depuis = today; await db.set(sub.id, sub);
      return { titre: 'Reçu envoyé', html: `<p>Le reçu de ${core().Q.eur(v)} pour ${per} est parti chez votre locataire. Il reste ${core().Q.eur(Math.max(0, sub.loyer + sub.charges - v))} à percevoir.</p><p>Pour le relancer : <a href="${SITE()}/#relance">lettre de relance</a>.</p>` };
    }
    case 'impaye': {
      sub.historique[p.k] = { etat: 'impaye', depuis: today }; await db.set(sub.id, sub);
      return { titre: 'On s’en occupe avec vous', html: `<p>Souvent, c’est un simple oubli. Commencez par un rappel aimable : <a href="${SITE()}/#relance">la lettre est prête ici</a>.</p><p>Nous vous recontacterons dans 7 jours. Si l’argent arrive avant, cliquez sur « Oui » dans l’email précédent.</p>` };
    }
    case 'nouveau-loyer': {
      if (today < p.des) return { titre: 'Pas encore', html: `<p>Le nouveau loyer s’appliquera à partir du ${core().Q.dLong(p.des)}. Revenez sur ce lien à cette date, ou après.</p>` };
      sub.journal.push({ le: today, quoi: `Loyer révisé : ${sub.loyer} → ${p.v}` }); sub.loyer = p.v; await db.set(sub.id, sub);
      return { titre: 'Loyer mis à jour', html: `<p>Les prochaines quittances indiqueront ${core().Q.eur(p.v)} hors charges.</p>` };
    }
    case 'resilier': {
      if (query.ok !== '1') return { titre: 'Arrêter l’abonnement ?', html: `<p>Les envois automatiques s’arrêteront. Les outils gratuits restent disponibles.</p><p><a href="?t=${encodeURIComponent(query.t || '')}&ok=1" style="color:#a3121b;font-weight:700">Oui, arrêter</a></p>` };
      if (sub.stripe?.subscription) await stripeCancel(sub.stripe.subscription);
      sub.statut = 'resilie'; sub.resilieLe = today; await db.set(sub.id, sub);
      return { titre: 'Abonnement arrêté', html: '<p>C’est fait. Aucun autre prélèvement ne sera effectué. Merci d’avoir utilisé Proprio Serein+.</p>' };
    }
  }
  return { titre: 'Lien invalide', html: '<p>Ce lien n’est pas reconnu.</p>' };
}
export function emailBienvenue(sub) {
  return sendMail({
    to: sub.bailleur.email, subject: 'Confirmez votre adresse – Proprio Serein+',
    text: `Bonjour ${sub.bailleur.nom},\n\nPour activer les envois automatiques, confirmez votre adresse :\n${lien(sub, 'verif', {})}\n\nRécapitulatif :\n- Locataire : ${sub.locataire.nom} (${sub.locataire.email})\n- Loyer : ${eur(sub.loyer)} + ${eur(sub.charges)} de charges, payé le ${sub.jour} du mois\n- Envoi : ${sub.mode === 'auto' ? 'automatique' : 'après votre confirmation en un clic'}\n\nPour arrêter à tout moment, gardez ce lien :\n${lien(sub, 'resilier', {}, 3650)}\n\nProprio Serein`
  });
}

// ---------- Paiement : Stripe (3 € par logement et par mois) ----------
async function stripe(pathname, params, method = 'POST') {
  const r = await fetch('https://api.stripe.com/v1/' + pathname, {
    method, headers: { authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY, 'content-type': 'application/x-www-form-urlencoded' },
    body: params ? new URLSearchParams(params) : undefined
  });
  const j = await r.json(); if (!r.ok) throw new Error('Stripe : ' + (j.error?.message || r.status)); return j;
}
export async function checkout(sub) {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_PRICE_ID) throw new Error('Paiement non configuré');
  const s = await stripe('checkout/sessions', {
    mode: 'subscription', 'line_items[0][price]': process.env.STRIPE_PRICE_ID, 'line_items[0][quantity]': '1',
    customer_email: sub.bailleur.email, client_reference_id: sub.id, locale: 'fr',
    success_url: `${SITE()}/#abonnement-ok`, cancel_url: `${SITE()}/#abonnement`
  });
  return s.url;
}
async function stripeCancel(id) { if (process.env.STRIPE_SECRET_KEY) await stripe('subscriptions/' + id, null, 'DELETE'); }
export async function stripeEvent(ev) {
  const o = ev.data?.object || {};
  if (ev.type === 'checkout.session.completed' && o.client_reference_id) {
    const sub = await db.get(o.client_reference_id); if (!sub) return;
    sub.statut = 'actif'; sub.stripe = { customer: o.customer, subscription: o.subscription }; await db.set(sub.id, sub);
    await sendMail({ to: sub.bailleur.email, subject: 'Abonnement activé – Proprio Serein+', text: `Merci ! Vos envois automatiques sont activés. Arrêt à tout moment :\n${lien(sub, 'resilier', {}, 3650)}\n\nProprio Serein` });
  }
  if (ev.type === 'customer.subscription.deleted') {
    for (const id of await db.list()) { const s = await db.get(id); if (s?.stripe?.subscription === o.id) { s.statut = 'resilie'; await db.set(id, s); } }
  }
}
