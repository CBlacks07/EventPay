"use server";

import { randomBytes } from "node:crypto";
import { and, between, eq, isNull, max, ne } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { EVENTS_TAG, eventTag } from "./catalog";
import { currentOrganizer, ownedEvent } from "./organizer-auth";
import { randomToken } from "./security";
import { serialLabel } from "./paper";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const MAX_BATCH = 2000;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I

/** Code imprimé sous le QR : 8 caractères au hasard, impossible à deviner */
const paperCode = () => [...randomBytes(8)].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");

async function context(eventId: string) {
  const org = await currentOrganizer();
  if (!org) return { error: "Ta session a expiré. Reconnecte-toi." } as const;
  const ev = await ownedEvent(org.id, eventId);
  if (!ev) return { error: "Événement introuvable." } as const;
  return { org, ev } as const;
}

function refresh(slug: string) {
  updateTag(EVENTS_TAG);
  updateTag(eventTag(slug));
}

/* ---------- Lots ---------- */

const batchSchema = z.object({
  tierName: z.string().min(1).max(40),
  quantity: z.number().int().min(1, "Au moins 1 ticket.").max(MAX_BATCH, `${MAX_BATCH} tickets maximum par lot.`),
});

/** Crée un lot de tickets papier : un code unique par ticket, numérotés à la suite */
export async function createBatch(eventId: string, input: z.input<typeof batchSchema>): Promise<Result<{ count: number }>> {
  const c = await context(eventId);
  if ("error" in c) return { ok: false, error: c.error! };
  const parsed = batchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Vérifie la quantité." };
  const { tierName, quantity } = parsed.data;
  const db = await getDb();

  const tier = await db.query.ticketTypes.findFirst({
    where: and(eq(schema.ticketTypes.eventId, c.ev.id), eq(schema.ticketTypes.name, tierName)),
  });
  if (!tier) return { ok: false, error: "Ce tarif n'existe pas." };

  try {
    const count = await db.transaction(async (tx) => {
      // Les tickets papier comptent dans la capacité, comme ceux vendus en ligne
      if (tier.capacity !== null) {
        const taken = await tx.$count(
          schema.tickets,
          and(eq(schema.tickets.eventSlug, c.ev.slug), eq(schema.tickets.tierName, tierName), ne(schema.tickets.status, "cancelled")),
        );
        if (taken + quantity > tier.capacity)
          throw new Error(`Il ne reste que ${Math.max(0, tier.capacity - taken)} places en « ${tierName} ». Augmente la capacité du tarif ou baisse la quantité.`);
      }
      const [{ last }] = await tx.select({ last: max(schema.tickets.serial) }).from(schema.tickets).where(eq(schema.tickets.eventSlug, c.ev.slug));
      const first = (last ?? 0) + 1;
      const [batch] = await tx
        .insert(schema.ticketBatches)
        .values({ eventId: c.ev.id, eventSlug: c.ev.slug, tierName, unitPrice: tier.price, quantity, firstSerial: first })
        .returning();
      const rows = Array.from({ length: quantity }, (_, i) => ({
        token: randomToken(16),
        code: paperCode(),
        eventSlug: c.ev.slug,
        tierName,
        holderName: `Ticket papier ${serialLabel(first + i)}`,
        batchId: batch.id,
        serial: first + i,
      }));
      for (let i = 0; i < rows.length; i += 500) await tx.insert(schema.tickets).values(rows.slice(i, i + 500));
      return quantity;
    });
    refresh(c.ev.slug);
    return { ok: true, count };
  } catch (err) {
    return { ok: false, error: err instanceof Error && !("code" in err) ? err.message : "Le lot n'a pas pu être créé. Réessaie." };
  }
}

/** Annule un lot (perdu, volé, mal imprimé) : ses tickets non utilisés ne passent plus */
export async function cancelBatch(eventId: string, batchId: string): Promise<Result<{ count: number }>> {
  const c = await context(eventId);
  if ("error" in c) return { ok: false, error: c.error! };
  const db = await getDb();
  const batch = await db.query.ticketBatches.findFirst({
    where: and(eq(schema.ticketBatches.id, batchId), eq(schema.ticketBatches.eventId, c.ev.id)),
  });
  if (!batch || batch.cancelledAt) return { ok: false, error: "Lot introuvable ou déjà annulé." };
  const cancelled = await db.transaction(async (tx) => {
    await tx.update(schema.ticketBatches).set({ cancelledAt: new Date() }).where(eq(schema.ticketBatches.id, batch.id));
    return tx
      .update(schema.tickets)
      .set({ status: "cancelled" })
      .where(and(eq(schema.tickets.batchId, batch.id), eq(schema.tickets.status, "valid")))
      .returning({ id: schema.tickets.id });
  });
  refresh(c.ev.slug);
  return { ok: true, count: cancelled.length };
}

/* ---------- Revendeurs ---------- */

const resellerSchema = z.object({
  name: z.string().trim().min(2, "Donne un nom au point de vente ou au revendeur.").max(60),
  phone: z.union([z.literal(""), z.string().regex(/^\d{8}$/, "Le numéro doit avoir 8 chiffres.")]),
  place: z.string().trim().max(80),
});

export async function addReseller(eventId: string, input: z.input<typeof resellerSchema>): Promise<Result> {
  const c = await context(eventId);
  if ("error" in c) return { ok: false, error: c.error! };
  const parsed = resellerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Vérifie les informations." };
  const db = await getDb();
  await db.insert(schema.resellers).values({
    organizerId: c.org.id,
    name: parsed.data.name,
    phone: parsed.data.phone || null,
    place: parsed.data.place || null,
  });
  return { ok: true };
}

const rangeSchema = z
  .object({
    resellerId: z.uuid("Choisis un revendeur."),
    from: z.number().int().min(1),
    to: z.number().int().min(1),
  })
  .refine((r) => r.to >= r.from, "Le dernier numéro doit être après le premier.")
  .refine((r) => r.to - r.from < 5000, "5 000 tickets maximum à la fois.");

async function ownReseller(organizerId: string, resellerId: string) {
  const db = await getDb();
  return db.query.resellers.findFirst({ where: and(eq(schema.resellers.id, resellerId), eq(schema.resellers.organizerId, organizerId)) });
}

/** Confie des tickets (par numéros) à un revendeur */
export async function assignRange(eventId: string, input: z.input<typeof rangeSchema>): Promise<Result<{ count: number }>> {
  const c = await context(eventId);
  if ("error" in c) return { ok: false, error: c.error! };
  const parsed = rangeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Vérifie les numéros." };
  const { resellerId, from, to } = parsed.data;
  if (!(await ownReseller(c.org.id, resellerId))) return { ok: false, error: "Revendeur introuvable." };
  const db = await getDb();
  // Seulement les tickets encore libres : un ticket ne peut pas être chez deux revendeurs
  const done = await db
    .update(schema.tickets)
    .set({ resellerId })
    .where(
      and(
        eq(schema.tickets.eventSlug, c.ev.slug),
        between(schema.tickets.serial, from, to),
        isNull(schema.tickets.resellerId),
        eq(schema.tickets.status, "valid"),
      ),
    )
    .returning({ id: schema.tickets.id });
  if (!done.length) return { ok: false, error: "Aucun ticket libre dans ces numéros (déjà confiés, annulés ou inexistants)." };
  return { ok: true, count: done.length };
}

/** Le revendeur rend des invendus : ils sont annulés et ne lui sont plus comptés */
export async function returnUnsold(eventId: string, input: z.input<typeof rangeSchema>): Promise<Result<{ count: number }>> {
  const c = await context(eventId);
  if ("error" in c) return { ok: false, error: c.error! };
  const parsed = rangeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Vérifie les numéros." };
  const { resellerId, from, to } = parsed.data;
  if (!(await ownReseller(c.org.id, resellerId))) return { ok: false, error: "Revendeur introuvable." };
  const db = await getDb();
  // Un ticket déjà scanné à l'entrée a été vendu : il ne peut pas revenir en invendu
  const done = await db
    .update(schema.tickets)
    .set({ status: "cancelled", returnedAt: new Date() })
    .where(
      and(
        eq(schema.tickets.eventSlug, c.ev.slug),
        eq(schema.tickets.resellerId, resellerId),
        between(schema.tickets.serial, from, to),
        eq(schema.tickets.status, "valid"),
      ),
    )
    .returning({ id: schema.tickets.id });
  if (!done.length) return { ok: false, error: "Aucun ticket de ce revendeur à reprendre dans ces numéros." };
  refresh(c.ev.slug);
  return { ok: true, count: done.length };
}

const paymentSchema = z.object({
  resellerId: z.uuid("Choisis un revendeur."),
  amount: z.number().int().min(1, "Indique un montant.").max(100_000_000),
  note: z.string().trim().max(120),
});

/** Note l'argent remis par un revendeur */
export async function recordPayment(eventId: string, input: z.input<typeof paymentSchema>): Promise<Result> {
  const c = await context(eventId);
  if ("error" in c) return { ok: false, error: c.error! };
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Vérifie le montant." };
  if (!(await ownReseller(c.org.id, parsed.data.resellerId))) return { ok: false, error: "Revendeur introuvable." };
  const db = await getDb();
  await db.insert(schema.resellerPayments).values({
    resellerId: parsed.data.resellerId,
    eventSlug: c.ev.slug,
    amount: parsed.data.amount,
    note: parsed.data.note || null,
  });
  return { ok: true };
}
