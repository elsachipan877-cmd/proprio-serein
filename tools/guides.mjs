// Génère les guides (proprioserein.fr/guides/) à partir de tools/guides-data.json. Lancé par Netlify à chaque mise en ligne.
import fs from 'node:fs';
const SITE = 'https://proprioserein.fr';
const D = JSON.parse(fs.readFileSync(new URL('./guides-data.json', import.meta.url), 'utf8'));
const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const ldJson = o => JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "');
function page(title, desc, canon, body, ld) {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(title)} – Proprio Serein</title>
<meta name="description" content="${e(desc)}">
<link rel="canonical" href="${canon}">
<meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:type" content="article"><meta property="og:url" content="${canon}">
<link rel="preconnect" href="https://fonts.bunny.net">
<link href="https://fonts.bunny.net/css?family=fraunces:600|public-sans:400,600,700&display=swap" rel="stylesheet">
<style>${D.style}</style>
${ld ? '<script type="application/ld+json">' + ldJson(ld) + '</script>' : ''}
</head>
<body>
<header><a class="logo" href="/">Proprio Serein</a><a href="/guides/">Tous les guides</a></header>
<main>
${body}
</main>
<footer>Outils gratuits pour les propriétaires qui louent : <a href="/">proprioserein.fr</a> · <a href="/#mentions">Mentions légales</a> · <a href="/#confidentialite">Confidentialité</a></footer>
</body>
</html>
`;
}
function render(g) {
  const b = [`<h1>${e(g.titre)}</h1>`, `<p class="maj">Mis à jour le ${D.maj}</p>`, `<p class="lead">${e(g.lead)}</p>`];
  const cta = `<a class="cta" href="/${g.outil[0]}/">${e(g.outil[1])} – gratuit</a>`;
  g.sections.forEach(([h, blocks], i) => {
    b.push(`<h2>${e(h)}</h2>`);
    for (let k = 0; k < blocks.length;) {
      if (blocks[k] === 'p') { b.push(`<p>${e(blocks[k + 1])}</p>`); k += 2; }
      else if (blocks[k] === 'ul') { const items = []; k++; while (k < blocks.length && blocks[k] !== 'p' && blocks[k] !== 'ul') items.push(blocks[k++]); b.push('<ul>' + items.map(x => `<li>${e(x)}</li>`).join('') + '</ul>'); }
    }
    if (i === 1) b.push(cta);
  });
  b.push(cta);
  b.push('<p class="note">Ce guide vous aide à comprendre les règles ; il ne remplace pas un conseil juridique. Pour une question précise, l’ADIL de votre département vous conseille gratuitement.</p>');
  b.push('<div class="src"><b>Sources</b><ul>' + g.sources.map(([t, u]) => `<li><a href="${u}" rel="noopener">${e(t)}</a></li>`).join('') + '</ul></div>');
  const canon = `${SITE}/guides/${g.slug}/`;
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: g.titre, description: g.desc, dateModified: D.majIso, inLanguage: 'fr', mainEntityOfPage: canon, publisher: { '@type': 'Organization', name: 'Proprio Serein', url: SITE } };
  return page(g.titre, g.desc, canon, b.join('\n'), ld);
}
for (const g of D.guides) { fs.mkdirSync(`guides/${g.slug}`, { recursive: true }); fs.writeFileSync(`guides/${g.slug}/index.html`, render(g)); }
const idx = ['<h1>Les guides du propriétaire</h1>', `<p class="maj">Mis à jour le ${D.maj}</p>`, '<p class="lead">Les règles qui comptent quand on loue un logement, expliquées simplement, avec l’outil gratuit qui va avec.</p>', '<div class="list">',
  ...D.guides.map(g => `<a href="/guides/${g.slug}/"><b>${e(g.titre)}</b><span>${e(g.desc)}</span></a>`), '</div>'];
fs.writeFileSync('guides/index.html', page('Les guides du propriétaire', 'Révision du loyer, dépôt de garantie, loyer impayé, quittance, DPE : les règles de la location expliquées simplement.', `${SITE}/guides/`, idx.join('\n')));
console.log('guides.mjs :', D.guides.length, 'guides');
