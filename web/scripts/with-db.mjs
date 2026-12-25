// Lance une commande Next avec une base PostgreSQL locale (PGlite).
//
//   node scripts/with-db.mjs dev     → base sur disque (.data/pglite), port 54329
//   node scripts/with-db.mjs build   → base en mémoire, port 54330
//   node scripts/with-db.mjs start   → base en mémoire, port 54330
//
// Étapes : démarrer la base → appliquer les migrations → lancer Next →
// à l'arrêt (Ctrl+C ou fin de la commande), fermer proprement la base.
// Si DATABASE_URL est défini (production), aucune base locale n'est lancée.
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const args = process.argv.slice(2);
const isDev = args[0] === "dev";
const port = isDev ? 54329 : 54330;

let server = null;
let db = null;
let url = process.env.DATABASE_URL;

if (!url) {
  const dataDir = isDev ? path.join(process.cwd(), ".data", "pglite") : undefined;
  if (dataDir) await mkdir(dataDir, { recursive: true });
  db = new PGlite(dataDir);
  await db.waitReady;
  server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 20 });
  await server.start();
  url = `postgres://postgres:postgres@127.0.0.1:${port}/postgres`;
  console.log(`✓ Base locale prête (${isDev ? "dossier .data/pglite" : "en mémoire"}, port ${port})`);
}

let closing = false;
async function shutdown(code) {
  if (closing) return;
  closing = true;
  try {
    await server?.stop();
    await db?.close(); // indispensable pour ne pas abîmer le dossier de données
  } finally {
    process.exit(code);
  }
}

const pool = new pg.Pool({ connectionString: url, max: 1 });
try {
  await migrate(drizzle(pool), { migrationsFolder: path.join(process.cwd(), "drizzle") });
  console.log("✓ Base de données à jour");
} catch (err) {
  console.error("✗ Migration impossible :", err.message);
  await pool.end();
  await shutdown(1);
}
await pool.end();

// Les arguments viennent de nos propres scripts npm (dev, build, start…)
const child = spawn(`next ${args.join(" ")}`, { stdio: "inherit", shell: true, env: { ...process.env, DATABASE_URL: url } });
child.on("exit", (code) => shutdown(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    child.kill(sig);
    // Si Next ne s'arrête pas tout seul, on ferme quand même la base
    setTimeout(() => shutdown(0), 4000).unref();
  });
}
