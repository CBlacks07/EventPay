import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";
import { seedIfEmpty } from "./seed";

// Connexion PostgreSQL standard.
// - En local, `npm run dev` démarre une base PGlite (dossier web/.data/pglite)
//   exposée comme un vrai serveur PostgreSQL sur le port 54329 ;
//   `npm run build` / `npm start` utilisent une base en mémoire sur le port 54330.
// - En production, il suffit de définir DATABASE_URL (Neon, Supabase…).
// Les migrations sont appliquées par scripts/migrate.mjs avant le démarrage.

type Db = NodePgDatabase<typeof schema>;

const defaultPort = process.env.NODE_ENV === "development" ? 54329 : 54330;
const url = process.env.DATABASE_URL ?? `postgres://postgres:postgres@127.0.0.1:${defaultPort}/postgres`;

const globalForDb = globalThis as unknown as { __dbPromise?: Promise<Db> };

async function init(): Promise<Db> {
  const pool = new pg.Pool({ connectionString: url, max: 5 });
  const db = drizzle(pool, { schema });
  await seedIfEmpty(db);
  return db;
}

/** Une seule connexion par processus (conservée entre les rechargements en dev) */
export function getDb() {
  globalForDb.__dbPromise ??= init().catch((err) => {
    // En cas d'échec, on retentera à la prochaine requête
    globalForDb.__dbPromise = undefined;
    throw err;
  });
  return globalForDb.__dbPromise;
}

export { schema };
