// Finitions ajoutées à toutes les pages après leur construction (lancé par Netlify, après pages.mjs) :
// icône du site, aperçu de partage (Facebook, WhatsApp, TikTok…), alerte sur la date de paiement de la quittance.
import fs from 'node:fs';
const SITE = 'https://proprioserein.fr';
const files = ['index.html'];
for (const d of fs.readdirSync('.', { withFileTypes: true })) if (d.isDirectory() && !d.name.startsWith('.') && fs.existsSync(`${d.name}/index.html`)) files.push(`${d.name}/index.html`);
if (fs.existsSync('guides')) for (const d of fs.readdirSync('guides', { withFileTypes: true })) if (d.isDirectory() && fs.existsSync(`guides/${d.name}/index.html`)) files.push(`guides/${d.name}/index.html`);
const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const get = (h, re) => { const m = h.match(re); return m ? m[1] : ''; };
for (const f of files) {
  let h = fs.readFileSync(f, 'utf8');
  if (h.includes('data-finitions')) continue;
  const title = get(h, /<title>([^<]*)<\/title>/), desc = get(h, /<meta name="description" content="([^"]*)">/);
  const url = get(h, /<link rel="canonical" href="([^"]*)">/) || `${SITE}/`;
  let tags = '<link rel="icon" href="/favicon.svg" type="image/svg+xml" data-finitions><meta name="theme-color" content="#1d3aa6">\n'
    + `<meta property="og:site_name" content="Proprio Serein"><meta property="og:locale" content="fr_FR"><meta property="og:image" content="${SITE}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Proprio Serein : une quittance de loyer tamponnée « Payé »"><meta name="twitter:card" content="summary_large_image">\n`;
  if (!h.includes('property="og:title"')) tags += `<meta property="og:type" content="website"><meta property="og:title" content="${attr(title)}"><meta property="og:description" content="${attr(desc)}"><meta property="og:url" content="${url}">\n`;
  h = h.replace('</head>', tags + '</head>');
  // Quittance : date de paiement d'exemple jamais dans le futur, et alerte si le paiement est daté après la signature
  h = h.replace('datePay:iso(new Date(now.getFullYear(),now.getMonth(),5))', 'datePay:iso(new Date(now.getFullYear(),now.getMonth(),Math.min(5,now.getDate())))');
  h = h.replace('<label><span>Date du paiement</span><input id="datePay" type="date"></label>\n', '<label><span>Date du paiement</span><input id="datePay" type="date"></label>\n<p class="hint" id="dateWarn" role="status" hidden style="background:#fff6dc;color:#6b4e00;border-radius:10px;padding:8px 12px;margin:-4px 0 12px">La date du paiement est après la date de signature. Une quittance se remet une fois le loyer reçu : vérifiez les deux dates.</p>\n');
  h = h.replace("    $('sampleNote').hidden=!isSample;\n", "    $('sampleNote').hidden=!isSample;\n    if($('dateWarn'))$('dateWarn').hidden=!(S.datePay&&S.dateDoc&&S.datePay>S.dateDoc);\n");
  // Hébergement Cloudflare Pages : compteur sur /api/compte, mentions légales de l'hébergeur
  h = h.replace("var u='/.netlify/functions/compte?t='", "var u='/api/compte?t='");
  h = h.replace("|\\.netlify\\.app$/.test(location.hostname)", "|\\.netlify\\.app$|\\.pages\\.dev$/.test(location.hostname)");
  if (process.env.CF_PAGES) h = h.replace('<p>Netlify, Inc., 101 2nd Street, Suite 575, San Francisco, CA 94105, États-Unis. Téléphone : +1 415 691 1573. Contact : privacy@netlify.com.</p>', '<p>Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, États-Unis. Téléphone : +1 (650) 319-8930. Contact : privacyquestions@cloudflare.com.</p>');
  if (process.env.CF_PAGES) h = h.replace('Comme tout hébergeur, Netlify enregistre', 'Comme tout hébergeur, Cloudflare enregistre').replace('Ces données sont traitées par Netlify, situé aux États-Unis', 'Ces données sont traitées par Cloudflare, situé aux États-Unis');
  // Typographie française : espace insécable avant ? ! : ; dans les titres (évite un « ? » seul en début de ligne)
  h = h.replace(/(<h[1-3][^>]*>)([^<]*)(<\/h[1-3]>)/g, (m, a, b, c) => a + b.replace(/ ([?!:;])/g, '&nbsp;$1') + c);
  fs.writeFileSync(f, h);
}
if (fs.existsSync('robots.txt')) fs.writeFileSync('robots.txt', fs.readFileSync('robots.txt', 'utf8').replace('Disallow: /.netlify/\n', 'Disallow: /.netlify/\nDisallow: /api/\n'));
console.log('finitions.mjs :', files.length, 'pages');
