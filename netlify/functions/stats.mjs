// Tableau de bord privé : /.netlify/functions/stats?k=<STATS_KEY>
import { getStore } from '@netlify/blobs';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export default async (req) => {
  const k = new URL(req.url).searchParams.get('k');
  if (!process.env.STATS_KEY || k !== process.env.STATS_KEY) return new Response('Accès refusé', { status: 403 });
  const store = getStore({ name: 'stats', consistency: 'strong' });
  const { blobs } = await store.list();
  const jours = blobs.map(b => b.key).sort().reverse().slice(0, 60);
  const rows = [], tot = { page: {}, pdf: {} };
  for (const j of jours) {
    const d = (await store.get(j, { type: 'json' })) || { page: {}, pdf: {} };
    const sp = Object.values(d.page).reduce((a, b) => a + b, 0), sd = Object.values(d.pdf).reduce((a, b) => a + b, 0);
    for (const t of ['page', 'pdf']) for (const [p, n] of Object.entries(d[t])) tot[t][p] = (tot[t][p] || 0) + n;
    rows.push(`<tr><td>${esc(j)}</td><td>${sp}</td><td>${sd}</td></tr>`);
  }
  const outils = [...new Set([...Object.keys(tot.page), ...Object.keys(tot.pdf)])].sort((a, b) => (tot.pdf[b] || 0) - (tot.pdf[a] || 0) || (tot.page[b] || 0) - (tot.page[a] || 0));
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Statistiques – Proprio Serein</title>
<body style="font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:30px auto;padding:0 16px;color:#11182e">
<h1 style="font-family:Georgia,serif">Statistiques (60 derniers jours)</h1>
<h2>Par outil</h2><table border="1" cellpadding="6" style="border-collapse:collapse"><tr><th>Outil</th><th>Pages vues</th><th>PDF créés</th></tr>
${outils.map(o => `<tr><td>${esc(o)}</td><td>${tot.page[o] || 0}</td><td>${tot.pdf[o] || 0}</td></tr>`).join('')}</table>
<h2>Par jour</h2><table border="1" cellpadding="6" style="border-collapse:collapse"><tr><th>Jour</th><th>Pages vues</th><th>PDF créés</th></tr>${rows.join('')}</table>
<p style="color:#555">Un « PDF créé » = quelqu'un a vraiment utilisé l'outil. C'est le meilleur signal.</p></body>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
};
