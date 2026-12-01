# Proprio Serein

Les documents du propriétaire bailleur, gratuits et simples : quittance, reçu de paiement partiel, révision du loyer, relance pour impayé, attestation de loyer, régularisation des charges, dépôt de garantie, état des lieux, bail et « Mon logement est-il louable ? ».

Site statique (`index.html`), hébergé sur Netlify. Les indices de référence des loyers (IRL) sont dans `irl.js`, mis à jour chaque trimestre après la publication de l'Insee.

Statistiques anonymes (pages vues et PDF créés par outil, sans cookie ni adresse IP) : fonctions `netlify/functions/compte.mjs` et `stats.mjs`. Le tableau de bord demande la clé `STATS_KEY`, définie dans les variables d'environnement Netlify.
