# Onva : le site

Application Next.js 16 (App Router) : site public, achat de tickets, espace organisateur, scanner et administration.

## Démarrer en local

Prérequis : Node.js 22 ou plus récent.

```bash
npm install
cp .env.example .env.local   # puis renseigne ADMIN_EMAIL et ADMIN_PASSWORD
npm run dev                  # http://localhost:3000
```

`npm run dev` démarre d'abord une base PostgreSQL locale (PGlite, données dans `.data/`), applique les migrations, puis lance Next. Arrête toujours le serveur avec **Ctrl+C** pour que la base se ferme proprement.

Au premier démarrage, la base est remplie avec un catalogue d'événements d'exemple, et le premier compte admin est créé à partir de `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Développement (base locale sur disque) |
| `npm run dev:https` | Idem en HTTPS, pour tester la caméra du scanner sur téléphone |
| `npm run build` / `npm start` | Compilation et démarrage en production (base en mémoire si `DATABASE_URL` est vide) |
| `npm run db:generate` | Crée une migration SQL après une modification de `src/db/schema.ts` |
| `npm run lint` | Vérification du code |

## Organisation

| Dossier | Contenu |
| --- | --- |
| `src/app` | Pages : accueil, `evenement/[slug]`, `commande`, `mes-tickets`, `scanner`, `organisateur`, `admin` |
| `src/components` | Composants d'interface (animations avec Motion, défilement avec Lenis) |
| `src/server` | Logique serveur : catalogue, commandes, paiement simulé, scanner, organisateurs, tickets papier, admin |
| `src/db` | Schéma Drizzle, connexion et remplissage initial |
| `drizzle` | Migrations SQL |
| `scripts/with-db.mjs` | Lance la base locale, les migrations, puis Next |

## En production

- Définir `DATABASE_URL` (PostgreSQL hébergé), `ADMIN_EMAIL`, `ADMIN_PASSWORD` et `NEXT_PUBLIC_SITE_URL`.
- Le paiement est **simulé** tant que `PAYMENTS_MODE` n'est pas `live` : brancher un prestataire Mobile Money agréé avant d'ouvrir les ventes.
