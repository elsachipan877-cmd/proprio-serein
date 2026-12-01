# Proprio Serein+ (abonnement à 3 €)

Branche de travail : rien ici n'est en ligne tant qu'elle n'est pas fusionnée dans `main`.

## Ce que fait l'abonnement
- Chaque mois, le jour du loyer + 3 jours : email au bailleur « Loyer reçu ? » avec 3 boutons.
  - Oui : la quittance (même PDF que le site) part chez le locataire, copie au bailleur.
  - En partie : reçu de paiement partiel du montant indiqué.
  - Non : aide à la relance, puis suivi 7 jours après (mise en demeure).
  - Sans réponse : rappel 5 jours après.
- Mode « automatique » possible (sans confirmation) pour les bailleurs qui le veulent.
- Révision du loyer : 30 jours avant la date du bail, calcul avec le dernier IRL + lettre PDF jointe ; un clic met le nouveau loyer dans les quittances suivantes.
- Rappels : régularisation des charges (mois choisi), déclaration d'occupation (1er juin).
- Résiliation en un clic (lien dans chaque email de bienvenue/activation).
- Accord du locataire pour l'envoi par email exigé (loi du 6 juillet 1989, art. 21).

## Technique
- `netlify/functions/` : `abo-inscription`, `abo-action` (liens des emails), `abo-quotidien` (tous les jours à 7 h UTC), `stripe-webhook`.
- Le moteur des documents est lu dans `index.html` + `irl.js` : une seule source de vérité.
- Données : Netlify Blobs (inclus dans Netlify, rien à installer).
- Emails : Brevo (France, 300 emails/jour gratuits).
- Paiement : Stripe Checkout, 3 € par mois.
- Test complet sans réseau : `npm install && npm test` (15 vérifications).

## Variables à créer dans Netlify (Project configuration > Environment variables)
| Nom | Valeur |
| --- | --- |
| `ABO_SECRET` | 40 caractères aléatoires (signe les liens des emails) |
| `BREVO_API_KEY` | clé API Brevo (compte gratuit) |
| `ABO_FROM` | `quittances@proprioserein.fr` (domaine à authentifier dans Brevo : 3 lignes DNS chez OVH) |
| `ABO_BETA` | `1` pour lancer gratuitement en bêta, sans paiement |
| `STRIPE_SECRET_KEY` | clé secrète Stripe (quand le paiement est ouvert) |
| `STRIPE_PRICE_ID` | identifiant du prix « 3 € / mois » créé dans Stripe |
| `STRIPE_WEBHOOK_SECRET` | secret du webhook `…/.netlify/functions/stripe-webhook` |

## Avant d'encaisser le premier euro (obligatoire)
1. Un statut : micro-entreprise (gratuit, en ligne sur formalites.entreprises.gouv.fr) → SIRET.
2. Les mentions légales ne peuvent plus être anonymes : nom, adresse, SIRET, email.
3. CGV + droit de rétractation de 14 jours + médiateur de la consommation.
4. Politique de confidentialité mise à jour (emails et adresses stockés, Brevo, Stripe, Netlify).
