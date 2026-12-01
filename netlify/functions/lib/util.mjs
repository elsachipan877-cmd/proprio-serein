import crypto from 'node:crypto';

// ---------- Stockage : Netlify Blobs en production, mémoire en test ----------
const mem = new Map();
let blobs = null;
async function store() {
  if (process.env.ABO_STORE === 'memory') return null;
  if (!blobs) { const m = await import('@netlify/blobs'); blobs = m.getStore({ name: 'abonnes', consistency: 'strong' }); }
  return blobs;
}
export const db = {
  async get(id) { const s = await store(); if (!s) return mem.has(id) ? structuredClone(mem.get(id)) : null; return s.get(id, { type: 'json' }); },
  async set(id, v) { const s = await store(); if (!s) { mem.set(id, structuredClone(v)); return; } await s.setJSON(id, v); },
  async del(id) { const s = await store(); if (!s) { mem.delete(id); return; } await s.delete(id); },
  async list() { const s = await store(); if (!s) return [...mem.keys()]; const { blobs: b } = await s.list(); return b.map(x => x.key); },
  _mem: mem
};

// ---------- Liens signés (pas de mot de passe : un lien par action) ----------
function secret() { const s = process.env.ABO_SECRET; if (!s || s.length < 32) throw new Error('ABO_SECRET manquant (32 caractères minimum)'); return s; }
const b64 = b => Buffer.from(b).toString('base64url');
export function sign(payload, ttlDays = 45) {
  const body = b64(JSON.stringify({ ...payload, exp: Date.now() + ttlDays * 864e5 }));
  const mac = b64(crypto.createHmac('sha256', secret()).update(body).digest());
  return body + '.' + mac;
}
export function verify(token) {
  const [body, mac] = String(token || '').split('.');
  if (!body || !mac) return null;
  const good = b64(crypto.createHmac('sha256', secret()).update(body).digest());
  if (mac.length !== good.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(good))) return null;
  const p = JSON.parse(Buffer.from(body, 'base64url').toString());
  return p.exp > Date.now() ? p : null;
}
export const newId = () => crypto.randomBytes(12).toString('base64url');

// ---------- Email : Brevo (société française, 300 envois/jour gratuits) ----------
export const outbox = [];
export async function sendMail({ to, cc, subject, text, html, attachments = [], replyTo }) {
  const msg = { to, cc, subject, text, html, attachments: attachments.map(a => ({ name: a.name, size: a.content.length })), replyTo };
  if (process.env.ABO_MAIL === 'dry' || !process.env.BREVO_API_KEY) { outbox.push(msg); return { dry: true }; }
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Proprio Serein', email: process.env.ABO_FROM || 'quittances@proprioserein.fr' },
      to: [].concat(to).map(email => ({ email })),
      cc: cc ? [].concat(cc).map(email => ({ email })) : undefined,
      replyTo: replyTo ? { email: replyTo } : undefined,
      subject, textContent: text, htmlContent: html || undefined,
      attachment: attachments.length ? attachments.map(a => ({ name: a.name, content: a.content.toString('base64') })) : undefined
    })
  });
  if (!r.ok) throw new Error('Brevo ' + r.status + ' ' + (await r.text()));
  return r.json();
}

// ---------- Dates (Europe/Paris) ----------
export function todayParis(d = new Date()) {
  const p = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  return p; // AAAA-MM-JJ
}
export const SITE = () => process.env.URL || 'https://proprioserein.fr';
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
export const page = (titre, corps, status = 200) => new Response(
  `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titre} – Proprio Serein</title>` +
  `<body style="font:17px/1.5 system-ui,sans-serif;background:#1d3aa6;color:#fff;margin:0;padding:40px 20px"><div style="max-width:560px;margin:auto;background:#fff;color:#11182e;border-radius:16px;padding:28px">` +
  `<h1 style="font:600 26px Georgia,serif;margin:0 0 12px">${titre}</h1>${corps}<p style="margin-top:24px"><a href="${SITE()}" style="color:#1d3aa6">Retour à Proprio Serein</a></p></div></body></html>`,
  { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
