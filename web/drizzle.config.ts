import { defineConfig } from "drizzle-kit";

// `npm run db:generate` crée une migration SQL à chaque changement de src/db/schema.ts
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
});
