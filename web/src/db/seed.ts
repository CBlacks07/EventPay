import { count } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { defaultSeedTiers, seedDetails } from "@/data/event-details";
import { events as sampleEvents } from "@/data/events";
import { hashPassword, randomToken } from "@/server/security";
import * as schema from "./schema";

// Les organisateurs des événements d'exemple n'ont pas de mot de passe utilisable :
// ils servent seulement à porter le catalogue. Un admin peut leur en créer un
// (« Nouveau mot de passe ») si besoin.
const emailFor = (name: string) =>
  `${name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")}@example.com`;

/**
 * Les événements d'exemple ne sont créés qu'en développement (ou si
 * SEED_SAMPLE_EVENTS=true) : en production, le site démarre avec un catalogue vide.
 */
const withSamples = process.env.NODE_ENV === "development" || process.env.SEED_SAMPLE_EVENTS === "true";

/** Premier démarrage : crée le premier admin (si configuré) et, en développement, le catalogue d'exemple */
export async function seedIfEmpty(db: NodePgDatabase<typeof schema>) {
  try {
    await seedAdmin(db);
    if (!withSamples) return;
    const [{ n }] = await db.select({ n: count() }).from(schema.events);
    if (n === 0) await seed(db);
  } catch (err) {
    // Plusieurs processus Next peuvent démarrer en même temps : un seul remplit la base
    if ((err as { code?: string }).code !== "23505") throw err;
  }
}

/**
 * Premier compte admin, créé à partir de ADMIN_EMAIL et ADMIN_PASSWORD
 * (fichier web/.env.local en local, variables d'environnement en production).
 * Sans ces variables, aucun admin n'est créé.
 */
async function seedAdmin(db: NodePgDatabase<typeof schema>) {
  const [{ n }] = await db.select({ n: count() }).from(schema.admins);
  if (n > 0) return;
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  await db
    .insert(schema.admins)
    .values({ name: "Équipe", email: email.toLowerCase(), passwordHash: await hashPassword(password) })
    .onConflictDoNothing();
}

async function seed(db: NodePgDatabase<typeof schema>) {
  const organizerIds = new Map<string, string>();

  for (const ev of sampleEvents) {
    const d = seedDetails[ev.slug];
    const name = d?.organizer ?? "Organisateur";
    if (!organizerIds.has(name)) {
      const [org] = await db
        .insert(schema.organizers)
        // Mot de passe aléatoire jamais communiqué : personne ne peut se connecter à ces comptes
        .values({ name, email: emailFor(name), passwordHash: await hashPassword(randomToken(32)), status: "approved" })
        .onConflictDoNothing()
        .returning();
      if (org) organizerIds.set(name, org.id);
    }

    const [created] = await db
      .insert(schema.events)
      .values({
        slug: ev.slug,
        organizerId: organizerIds.get(name)!,
        title: ev.title,
        category: ev.category,
        venue: ev.venue,
        city: ev.city,
        start: ev.start,
        image: ev.image,
        about: d?.about ?? "",
        program: d?.program ?? [],
        adultsOnly: d?.adultsOnly ?? false,
        status: "published",
        popular: ev.popular ?? false,
        // Pas de code de contrôle : l'organisateur le génère depuis son espace
        staffCodeHash: null,
      })
      .returning();

    const tiers = d?.tiers ?? defaultSeedTiers(ev.priceFrom);
    await db.insert(schema.ticketTypes).values(
      tiers.map((t, i) => ({ eventId: created.id, name: t.name, detail: t.detail, price: t.price, capacity: t.capacity, position: i })),
    );
  }
}
