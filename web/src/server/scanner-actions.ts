"use server";

import { and, count, eq, or } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getEventTitles } from "./catalog";
import { matchesHash } from "./security";
import { closeStaffSession, openStaffSession, staffSessionEvent } from "./staff";

export type ScanOutcome =
  | { result: "valid"; holder: string; tier: string; code: string }
  | { result: "already_used"; holder: string; tier: string; code: string; usedAt: string }
  | { result: "wrong_event"; eventTitle: string; code: string }
  | { result: "cancelled"; code: string }
  | { result: "unknown" };

const fmtTime = (d: Date) =>
  d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lome" }).replace(":", "h");

/** Connexion d'un agent : le code d'accès de l'événement choisi */
export async function staffLogin(eventSlug: string, code: string): Promise<{ ok: boolean; error?: string }> {
  const db = await getDb();
  const ev = await db.query.events.findFirst({ where: eq(schema.events.slug, String(eventSlug)) });
  if (!ev?.staffCodeHash) return { ok: false, error: "L'organisateur n'a pas encore créé de code pour cet événement." };
  if (!matchesHash(String(code).trim(), ev.staffCodeHash)) {
    // Petit délai pour ralentir les essais en série
    await new Promise((r) => setTimeout(r, 700));
    return { ok: false, error: "Ce code ne correspond pas. Demande-le à l'organisateur." };
  }
  await openStaffSession(ev.slug);
  return { ok: true };
}

export async function staffLogout() {
  await closeStaffSession();
}

const checkInSchema = z.object({
  eventSlug: z.string().min(1).max(100),
  value: z.string().trim().min(4).max(200),
});

/**
 * Valide un ticket à l'entrée. La mise à jour « valid → used » est atomique :
 * si deux agents scannent le même ticket en même temps, un seul passe.
 */
export async function checkIn(input: z.input<typeof checkInSchema>): Promise<ScanOutcome | { error: string }> {
  const parsed = checkInSchema.safeParse(input);
  if (!parsed.success) return { result: "unknown" };
  const { eventSlug, value } = parsed.data;
  // La session ne vaut que pour l'événement pour lequel le code a été saisi
  if ((await staffSessionEvent()) !== eventSlug) return { error: "Ta session a expiré. Entre à nouveau le code d'accès." };

  const db = await getDb();
  // Le QR contient le jeton ; la saisie manuelle utilise le code lisible (ex. P782FD-1)
  const match = or(eq(schema.tickets.token, value), eq(schema.tickets.code, value.toUpperCase()));

  const [validated] = await db
    .update(schema.tickets)
    .set({ status: "used", usedAt: new Date() })
    .where(and(match, eq(schema.tickets.eventSlug, eventSlug), eq(schema.tickets.status, "valid")))
    .returning();

  if (validated) {
    await db.insert(schema.scans).values({ ticketId: validated.id, eventSlug, result: "valid" });
    return { result: "valid", holder: validated.holderName, tier: validated.tierName, code: validated.code };
  }

  // Pas validé : on cherche pourquoi
  const ticket = await db.query.tickets.findFirst({ where: match });
  let outcome: ScanOutcome;
  if (!ticket) outcome = { result: "unknown" };
  else if (ticket.eventSlug !== eventSlug)
    outcome = {
      result: "wrong_event",
      eventTitle: (await getEventTitles([ticket.eventSlug])).get(ticket.eventSlug)?.title ?? "un autre événement",
      code: ticket.code,
    };
  else if (ticket.status === "cancelled") outcome = { result: "cancelled", code: ticket.code };
  else
    outcome = {
      result: "already_used",
      holder: ticket.holderName,
      tier: ticket.tierName,
      code: ticket.code,
      usedAt: ticket.usedAt ? fmtTime(ticket.usedAt) : "",
    };

  await db.insert(schema.scans).values({ ticketId: ticket?.id ?? null, eventSlug, result: outcome.result });
  return outcome;
}

/** Nombre d'entrées validées / tickets émis pour un événement */
export async function eventStats(eventSlug: string): Promise<{ entered: number; issued: number } | { error: string }> {
  if ((await staffSessionEvent()) !== eventSlug) return { error: "Session expirée." };
  const db = await getDb();
  const rows = await db
    .select({ status: schema.tickets.status, n: count() })
    .from(schema.tickets)
    .where(eq(schema.tickets.eventSlug, eventSlug))
    .groupBy(schema.tickets.status);
  const get = (s: string) => rows.find((r) => r.status === s)?.n ?? 0;
  return { entered: get("used"), issued: get("valid") + get("used") };
}
