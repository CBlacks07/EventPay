"use server";

import { and, count, eq, ne } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { galleryPaths } from "@/lib/gallery";
import { EVENTS_TAG, eventTag } from "./catalog";
import { closeOrganizerSession, currentOrganizer, openOrganizerSession, ownedEvent } from "./organizer-auth";
import { hashPassword, randomToken, sha256, staffAccessCode, verifyPassword } from "./security";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const first = (e: z.ZodError) => e.issues[0]?.message ?? "Vérifie les informations saisies.";

/* ------------------------------------------------------------------ */
/* Compte                                                              */
/* ------------------------------------------------------------------ */

const signUpSchema = z.object({
  name: z.string().trim().min(2, "Indique le nom de ta structure ou ton nom.").max(80),
  email: z.email("Cette adresse email n'a pas l'air complète.").trim().toLowerCase(),
  phone: z.union([z.literal(""), z.string().regex(/^\d{8}$/, "Le numéro doit avoir 8 chiffres.")]),
  password: z.string().min(8, "Le mot de passe doit faire au moins 8 caractères.").max(200),
});

export async function signUp(input: z.input<typeof signUpSchema>): Promise<Result> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: first(parsed.error) };
  const db = await getDb();
  const [created] = await db
    .insert(schema.organizers)
    .values({
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      passwordHash: await hashPassword(parsed.data.password),
    })
    .onConflictDoNothing()
    .returning();
  if (!created) return { ok: false, error: "Un compte existe déjà avec cet email. Connecte-toi plutôt." };
  await openOrganizerSession(created.id);
  return { ok: true };
}

export async function signIn(input: { email: string; password: string }): Promise<Result> {
  const email = String(input.email ?? "").trim().toLowerCase();
  const db = await getDb();
  const org = await db.query.organizers.findFirst({ where: eq(schema.organizers.email, email) });
  const ok = org ? await verifyPassword(String(input.password ?? ""), org.passwordHash) : false;
  if (!org || !ok) {
    await new Promise((r) => setTimeout(r, 700)); // ralentit les essais en série
    return { ok: false, error: "Email ou mot de passe incorrect." };
  }
  if (org.status === "suspended") return { ok: false, error: "Ton compte est suspendu. Contacte l'équipe pour en savoir plus." };
  await openOrganizerSession(org.id);
  return { ok: true };
}

export async function signOut() {
  await closeOrganizerSession();
  redirect("/organisateur/connexion");
}

/* ------------------------------------------------------------------ */
/* Événements                                                          */
/* ------------------------------------------------------------------ */

const tierSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Chaque tarif a besoin d'un nom.").max(40),
  detail: z.string().trim().max(80).default(""),
  price: z.number().int("Le prix doit être un nombre entier.").min(0).max(5_000_000),
  capacity: z.number().int().min(1, "Le nombre de places doit être d'au moins 1.").max(200_000).nullable(),
});

const eventSchema = z.object({
  title: z.string().trim().min(3, "Donne un nom à ton événement (3 caractères minimum).").max(90),
  category: z.enum(["concerts", "soirees", "festivals", "sport", "humour", "conferences"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choisis une date."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Choisis une heure de début."),
  venue: z.string().trim().min(2, "Indique le lieu.").max(80),
  city: z.string().trim().min(2, "Indique la ville.").max(40),
  image: z.string().refine((v) => galleryPaths.includes(v), "Choisis une affiche."),
  about: z.string().trim().max(1500),
  program: z.string().max(1500),
  adultsOnly: z.boolean(),
  tiers: z.array(tierSchema).min(1, "Ajoute au moins un tarif.").max(6, "6 tarifs maximum."),
});

export type EventInput = z.input<typeof eventSchema>;

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60) || "evenement";

function refresh(slug: string) {
  updateTag(EVENTS_TAG);
  updateTag(eventTag(slug));
}

/** Crée l'événement (en brouillon) ou met à jour un événement existant */
export async function saveEvent(eventId: string | null, input: EventInput): Promise<Result<{ eventId: string }>> {
  const org = await currentOrganizer();
  if (!org) return { ok: false, error: "Ta session a expiré. Reconnecte-toi." };
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: first(parsed.error) };
  const d = parsed.data;
  const names = d.tiers.map((t) => t.name.toLowerCase());
  if (new Set(names).size !== names.length) return { ok: false, error: "Deux tarifs ne peuvent pas avoir le même nom." };

  const values = {
    title: d.title,
    category: d.category,
    venue: d.venue,
    city: d.city,
    start: `${d.date}T${d.time}`,
    image: d.image,
    about: d.about,
    program: d.program
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 10),
    adultsOnly: d.adultsOnly,
  };

  const db = await getDb();

  if (!eventId) {
    let slug = slugify(d.title);
    const [taken] = await db.select({ n: count() }).from(schema.events).where(eq(schema.events.slug, slug));
    if (taken.n > 0) slug = `${slug}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, "x")}`;
    const created = await db.transaction(async (tx) => {
      const [ev] = await tx
        .insert(schema.events)
        .values({ ...values, slug, organizerId: org.id, status: "draft" })
        .returning();
      await tx
        .insert(schema.ticketTypes)
        .values(d.tiers.map((t, i) => ({ eventId: ev.id, name: t.name, detail: t.detail, price: t.price, capacity: t.capacity, position: i })));
      return ev;
    });
    refresh(created.slug);
    return { ok: true, eventId: created.id };
  }

  const ev = await ownedEvent(org.id, eventId);
  if (!ev) return { ok: false, error: "Événement introuvable." };

  // Ventes par tarif : on protège ce qui a déjà été vendu
  const soldRows = await db
    .select({ tier: schema.tickets.tierName, n: count() })
    .from(schema.tickets)
    .where(and(eq(schema.tickets.eventSlug, ev.slug), ne(schema.tickets.status, "cancelled")))
    .groupBy(schema.tickets.tierName);
  const soldOf = (name: string) => soldRows.find((r) => r.tier === name)?.n ?? 0;
  const existing = await db.query.ticketTypes.findMany({ where: eq(schema.ticketTypes.eventId, ev.id) });

  for (const old of existing) {
    const next = d.tiers.find((t) => t.id === old.id);
    const sold = soldOf(old.name);
    if (sold === 0) continue;
    if (!next) return { ok: false, error: `Le tarif « ${old.name} » a déjà des ventes : il ne peut pas être supprimé.` };
    if (next.name !== old.name) return { ok: false, error: `Le tarif « ${old.name} » a déjà des ventes : son nom ne peut plus changer.` };
    if (next.capacity !== null && next.capacity < sold)
      return { ok: false, error: `« ${old.name} » : ${sold} places sont déjà vendues, la capacité ne peut pas être inférieure.` };
  }

  await db.transaction(async (tx) => {
    await tx.update(schema.events).set(values).where(eq(schema.events.id, ev.id));
    for (const old of existing) {
      if (!d.tiers.some((t) => t.id === old.id)) await tx.delete(schema.ticketTypes).where(eq(schema.ticketTypes.id, old.id));
    }
    for (const [i, t] of d.tiers.entries()) {
      const row = { name: t.name, detail: t.detail, price: t.price, capacity: t.capacity, position: i };
      if (t.id && existing.some((o) => o.id === t.id)) await tx.update(schema.ticketTypes).set(row).where(eq(schema.ticketTypes.id, t.id));
      else await tx.insert(schema.ticketTypes).values({ ...row, eventId: ev.id });
    }
  });
  refresh(ev.slug);
  return { ok: true, eventId: ev.id };
}

/** Mettre en ligne ou repasser en brouillon */
export async function setPublished(eventId: string, published: boolean): Promise<Result> {
  const org = await currentOrganizer();
  if (!org) return { ok: false, error: "Ta session a expiré. Reconnecte-toi." };
  const ev = await ownedEvent(org.id, eventId);
  if (!ev) return { ok: false, error: "Événement introuvable." };
  if (published && org.status !== "approved")
    return { ok: false, error: "Ton compte est en cours de validation par l'équipe. Tu pourras publier dès qu'il sera validé." };
  if (published && ev.blockedReason)
    return { ok: false, error: "Cet événement a été bloqué par l'équipe. Contacte-nous pour le débloquer." };
  const db = await getDb();
  await db
    .update(schema.events)
    .set({ status: published ? "published" : "draft" })
    .where(eq(schema.events.id, ev.id));
  refresh(ev.slug);
  return { ok: true };
}

/** Nouveau code pour les agents de contrôle (affiché une seule fois, l'ancien ne marche plus) */
export async function regenerateStaffCode(eventId: string): Promise<Result<{ code: string }>> {
  const org = await currentOrganizer();
  if (!org) return { ok: false, error: "Ta session a expiré. Reconnecte-toi." };
  const ev = await ownedEvent(org.id, eventId);
  if (!ev) return { ok: false, error: "Événement introuvable." };
  const code = staffAccessCode();
  const db = await getDb();
  await db.update(schema.events).set({ staffCodeHash: sha256(code) }).where(eq(schema.events.id, ev.id));
  // Les agents déjà connectés avec l'ancien code sont déconnectés
  await db.delete(schema.staffSessions).where(eq(schema.staffSessions.eventSlug, ev.slug));
  return { ok: true, code };
}
