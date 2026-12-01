// Construit une vraie page par outil pour Google (lancé par Netlify à chaque mise en ligne).
// Chaque page = index.html avec son propre titre, sa description et son adresse ; elle ouvre directement le bon outil.
import fs from 'node:fs';
const SITE = 'https://proprioserein.fr';
const PAGES = [
  ['quittance-de-loyer', 'quittance', 'Quittance de loyer gratuite en PDF', 'Créez une quittance de loyer conforme en 30 secondes, gratuite et sans inscription. PDF prêt à envoyer à votre locataire.'],
  ['recu-paiement-partiel-loyer', 'recu-partiel', 'Reçu de paiement partiel de loyer', 'Le locataire n’a payé qu’une partie du loyer ? Créez le reçu de paiement partiel en PDF, gratuitement.'],
  ['revision-loyer-irl', 'revision', 'Révision du loyer avec l’IRL : calcul et lettre', 'Calculez la révision annuelle de votre loyer avec le dernier indice IRL de l’Insee et obtenez la lettre pour votre locataire. Gratuit.'],
  ['lettre-relance-loyer-impaye', 'relance', 'Loyer impayé : lettre de relance et mise en demeure', 'Rappel aimable, mise en demeure, lettre au garant : la bonne lettre au bon moment en cas de loyer impayé. Gratuit, en PDF.'],
  ['attestation-de-loyer', 'attestation', 'Attestation de loyer pour la CAF ou la banque', 'Créez l’attestation de loyer que votre locataire vous demande pour la CAF ou sa banque. Gratuite, signée, en PDF.'],
  ['regularisation-des-charges', 'charges', 'Régularisation des charges locatives : calcul et décompte', 'Comparez provisions et dépenses réelles, calculez le solde et envoyez le décompte annuel des charges à votre locataire. Gratuit.'],
  ['restitution-depot-de-garantie', 'depot', 'Restitution du dépôt de garantie : délai, retenues et lettre', 'Date limite, retenues autorisées, pénalités de retard : rendez le dépôt de garantie sans erreur, lettre de décompte incluse.'],
  ['bail-de-location', 'bail', 'Bail de location vide ou meublée conforme', 'Rédigez un bail de location vide ou meublée conforme au modèle officiel, avec la liste des documents à joindre. Gratuit, en PDF.'],
  ['etat-des-lieux', 'edl', 'État des lieux d’entrée et de sortie, pièce par pièce', 'Faites l’état des lieux sur votre téléphone, pièce par pièce, puis téléchargez le PDF à signer. Comparaison entrée/sortie incluse.'],
  ['logement-louable-dpe-diagnostics', 'louable', 'Mon logement est-il louable ? DPE, décence, diagnostics', 'DPE, logement décent, diagnostics obligatoires, permis de louer : vérifiez en 2 minutes si votre logement peut être loué.']
];
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
let src = fs.readFileSync('index.html', 'utf8');
// Lien vers les guides dans le pied de page (une seule fois)
if (!src.includes('href="/guides/"')) src = src.replace('<p class="flinks">', '<p class="flinks"><a href="/guides/">Guides du propriétaire</a> · ');
const desc = /<meta name="description" content="[^"]*">/, title = /<title>[^<]*<\/title>/;
if (!desc.test(src) || !title.test(src)) throw new Error('index.html : titre ou description introuvable');
// Page d'accueil : adresse officielle
fs.writeFileSync('index.html', src.includes('rel="canonical"') ? src : src.replace(title, m => m + `\n<link rel="canonical" href="${SITE}/">`));
for (const [slug, hash, t, d] of PAGES) {
  const html = src
    .replace(title, `<title>${esc(t)} – Proprio Serein</title>\n<link rel="canonical" href="${SITE}/${slug}/">\n<script>if(!location.hash)history.replaceState(null,'','#${hash}')</script>`)
    .replace(desc, `<meta name="description" content="${esc(d)}">`);
  fs.mkdirSync(slug, { recursive: true });
  fs.writeFileSync(`${slug}/index.html`, html);
}
const today = new Date().toISOString().slice(0, 10);
const GUIDES = fs.existsSync('guides') ? [`${SITE}/guides/`, ...fs.readdirSync('guides', { withFileTypes: true }).filter(d => d.isDirectory() && fs.existsSync(`guides/${d.name}/index.html`)).map(d => `${SITE}/guides/${d.name}/`)] : [];
fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  [`${SITE}/`, ...PAGES.map(p => `${SITE}/${p[0]}/`), ...GUIDES].map(u => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') + '\n</urlset>\n');
fs.writeFileSync('robots.txt', `User-agent: *\nAllow: /\nDisallow: /.netlify/\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('pages.mjs :', PAGES.length, 'pages + sitemap.xml');
