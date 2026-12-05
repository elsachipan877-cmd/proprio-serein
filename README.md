# Proprio Serein

Les documents du propriétaire bailleur, gratuits et simples : quittance, reçu de paiement partiel, révision du loyer, relance pour impayé, attestation de loyer, régularisation des charges, dépôt de garantie, état des lieux, bail et « Mon logement est-il louable ? ».

Site statique (`index.html`), hébergé sur Cloudflare Pages (projet `proprio-serein`, déployé à chaque modification de la branche `main`). Commande de construction : `node tools/assets.mjs && node tools/guides.mjs && node tools/pages.mjs && node tools/finitions.mjs`, dossier publié : la racine. Les indices de référence des loyers (IRL) sont dans `irl.js`, mis à jour chaque trimestre après la publication de l'Insee.

Statistiques anonymes (pages vues et PDF créés par outil, sans cookie ni adresse IP) : fonctions `functions/api/compte.js` et `functions/api/stats.js`, qui utilisent l'espace KV `proprio-serein-stats` lié sous le nom `STATS`. Le tableau de bord (`/api/stats?k=…`) demande la clé `STATS_KEY`, à définir dans les variables du projet Cloudflare Pages.

L'ancienne configuration Netlify (`netlify.toml`, `netlify/functions/`) reste en place tant que le domaine n'a pas été basculé.

Liste d'attente « Me prévenir » (sous la quittance) : les emails sont enregistrés par `netlify/functions/attente.mjs` (Netlify Blobs, magasin `attente`) ou `functions/api/attente.js` (Cloudflare, clés `attente:<email>` dans le KV `STATS`). La liste s'affiche en bas du tableau de bord des statistiques.

Accueil : formulaire « Me prévenir », suggestions « Il vous manque un document ? » (`functions/api/suggestion.js`, clés `suggestion:` dans le KV `STATS`, visibles dans le tableau de bord) et bouton Partager. Le module PDF (jsPDF) est chargé en `defer` pour afficher la page plus vite sur mobile.
