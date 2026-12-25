"use server";

import { and, eq, inArray } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { audit, closeAdminSession, currentAdmin, openAdminSession } from "./admin-auth";
import { EVENTS_TAG, eventTag } from "./catalog";
import { hashPassword, randomToken, verifyPassword } from "./security";

// Toutes les actions de l'équipe : chacune vérifie la session admin,
// s'enregistre dans le journal et rafraîchit l'écran.

type Result = { ok: true } | { ok: false; error: string };

async function admin() {
  const a = await currentAdmin();
  if (!a) redirect("/admin/connexion");
  return a;
}

const reasonOf = (form: FormData) => String(form.get("reason") ?? "").trim().slice(0, 300);

function refreshCatalog(slug?: string) {
  updateTag(EVENTS_TAG);
  if (slug) updateTag(eventTag(slug));
}

/* ---------- Connexion ---------- */

export async function adminSignIn(input: { email: string; password: string }): Promise<Result> {
  const email = String(input.email ?? "").trim().toLowerCase();
  const db = await getDb();
  const found = await db.query.admins.findFirst({ where: eq(schema.admins.email, email) });
  const ok = found ? await verifyPassword(String(input.password ?? ""), found.passwordHash) : false;
  if (!found || !ok) {
    await new Promise((r) => setTimeout(r, 900));
    return { ok: false, error: "Email ou mot de passe incorrect." };
  }
  await openAdminSession(found.id);
  await audit(found.id, "Connexion", found.email);
  return { ok: true };
}

/** L'admin connecté change son propre mot de passe (les autres sessions sont fermées) */
export async function changeAdminPassword(input: { current: string; next: string; confirm: string }): Promise<Result> {
  const a = await admin();
  const next = String(input.next ?? "");
  if (next.length < 12) return { ok: false, error: "Le nouveau mot de passe doit faire au moins 12 caractères." };
  if (next !== input.confirm) return { ok: false, error: "Les deux nouveaux mots de passe ne sont pas identiques." };
  const db = await getDb();
  const row = await db.query.admins.findFirst({ where: eq(schema.admins.id, a.id) });
  if (!row || !(await verifyPassword(String(input.current ?? ""), row.passwordHash))) {
    await new Promise((r) => setTimeout(r, 700));
    return { ok: false, error: "Le mot de passe actuel est incorrect." };
  }
  if (await verifyPassword(next, row.passwordHash)) return { ok: false, error: "Choisis un mot de passe différent de l'actuel." };
  await db.update(schema.admins).set({ passwordHash: await hashPassword(next) }).where(eq(schema.admins.id, a.id));
  // On ferme les autres sessions, puis on rouvre celle-ci
  await db.delete(schema.adminSessions).where(eq(schema.adminSessions.adminId, a.id));
  await openAdminSession(a.id);
  await audit(a.id, "Mot de passe admin changé", a.email);
  return { ok: true };
}

export async function adminSignOut() {
  await closeAdminSession();
  redirect("/admin/connexion");
}

/* ---------- Organisateurs ---------- */

export async function setOrganizerStatus(organizerId: string, status: "approved" | "suspended", form: FormData) {
  const a = await admin();
  const reason = reasonOf(form);
  if (status === "suspended" && !reason) return;
  const db = await getDb();
  const org = await db.query.organizers.findFirst({ where: eq(schema.organizers.id, organizerId) });
  if (!org) return;

  await db.update(schema.organizers).set({ status }).where(eq(schema.organizers.id, org.id));
  if (status === "suspended") {
    // Compte suspendu : ses événements sortent de la vente et ses sessions sont fermées
    const evs = await db.query.events.findMany({ where: eq(schema.events.organizerId, org.id) });
    await db.update(schema.events).set({ status: "draft" }).where(eq(schema.events.organizerId, org.id));
    await db.delete(schema.organizerSessions).where(eq(schema.organizerSessions.organizerId, org.id));
    evs.forEach((e) => updateTag(eventTag(e.slug)));
  }
  refreshCatalog();
  await audit(
    a.id,
    status === "approved" ? (org.status === "suspended" ? "Organisateur réactivé" : "Organisateur validé") : "Organisateur suspendu",
    `${org.name} (${org.email})`,
    reason,
  );
  refresh();
}

/* ---------- Événements ---------- */

export async function blockEvent(eventId: string, form: FormData) {
  const a = await admin();
  const reason = reasonOf(form);
  if (!reason) return;
  const db = await getDb();
  const [ev] = await db
    .update(schema.events)
    .set({ status: "draft", blockedReason: reason })
    .where(eq(schema.events.id, eventId))
    .returning();
  if (!ev) return;
  refreshCatalog(ev.slug);
  await audit(a.id, "Événement bloqué", ev.title, reason);
  refresh();
}

export async function unblockEvent(eventId: string) {
  const a = await admin();
  const db = await getDb();
  const [ev] = await db.update(schema.events).set({ blockedReason: null }).where(eq(schema.events.id, eventId)).returning();
  if (!ev) return;
  refreshCatalog(ev.slug);
  await audit(a.id, "Événement débloqué", ev.title, "L'organisateur peut le remettre en ligne");
  refresh();
}

/* ---------- Tickets et commandes ---------- */

/** Remettre un ticket valide (scanné par erreur) ou l'annuler */
export async function setTicketStatus(ticketId: string, status: "valid" | "cancelled", form: FormData) {
  const a = await admin();
  const reason = reasonOf(form);
  const db = await getDb();
  const ticket = await db.query.tickets.findFirst({ where: eq(schema.tickets.id, ticketId) });
  if (!ticket) return;
  if (status === "cancelled" && !reason) return;
  // On ne « remet valide » qu'un ticket d'une commande payée, ou d'un lot papier non annulé
  if (status === "valid") {
    if (ticket.orderId) {
      const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, ticket.orderId) });
      if (order?.status !== "paid") return;
    } else if (ticket.batchId) {
      const batch = await db.query.ticketBatches.findFirst({ where: eq(schema.ticketBatches.id, ticket.batchId) });
      if (!batch || batch.cancelledAt) return;
    }
  }
  await db
    .update(schema.tickets)
    .set({ status, usedAt: status === "valid" ? null : ticket.usedAt, returnedAt: status === "valid" ? null : ticket.returnedAt })
    .where(eq(schema.tickets.id, ticket.id));
  refreshCatalog(ticket.eventSlug);
  await audit(
    a.id,
    status === "valid" ? (ticket.status === "used" ? "Ticket remis valide" : "Ticket réactivé") : "Ticket annulé",
    `${ticket.code} (${ticket.holderName})`,
    reason,
  );
  refresh();
}

/** Annuler toute une commande ; « remboursée » si l'argent a été rendu au client */
export async function cancelOrder(orderId: string, refunded: boolean, form: FormData) {
  const a = await admin();
  const reason = reasonOf(form);
  if (!reason) return;
  const db = await getDb();
  const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!order || order.status !== "paid") return;
  await db.transaction(async (tx) => {
    await tx
      .update(schema.orders)
      .set({ status: refunded ? "refunded" : "cancelled" })
      .where(eq(schema.orders.id, order.id));
    await tx
      .update(schema.tickets)
      .set({ status: "cancelled" })
      .where(and(eq(schema.tickets.orderId, order.id), inArray(schema.tickets.status, ["valid", "used"])));
  });
  refreshCatalog(order.eventSlug);
  await audit(a.id, refunded ? "Commande remboursée" : "Commande annulée", `Commande ${order.ref}`, reason);
  refresh();
}

/* ---------- Clients ---------- */

const customerSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().max(60),
  email: z.union([z.literal(""), z.email().max(120)]),
});

export async function updateCustomer(userId: string, form: FormData) {
  const a = await admin();
  const parsed = customerSchema.safeParse({
    firstName: form.get("firstName"),
    lastName: form.get("lastName") ?? "",
    email: String(form.get("email") ?? "").trim(),
  });
  if (!parsed.success) return;
  const db = await getDb();
  const [user] = await db
    .update(schema.users)
    .set({ firstName: parsed.data.firstName, lastName: parsed.data.lastName || null, email: parsed.data.email || null })
    .where(eq(schema.users.id, userId))
    .returning();
  if (!user) return;
  // Le nom corrigé apparaît aussi sur ses tickets
  const holder = [user.firstName, user.lastName].filter(Boolean).join(" ");
  const orderIds = (await db.query.orders.findMany({ where: eq(schema.orders.userId, user.id) })).map((o) => o.id);
  if (orderIds.length) await db.update(schema.tickets).set({ holderName: holder }).where(inArray(schema.tickets.orderId, orderIds));
  await audit(a.id, "Client modifié", `+228 ${user.phone}`, holder);
  refresh();
}

/** Nouveau mot de passe provisoire pour un organisateur qui l'a perdu (affiché une seule fois) */
export async function resetOrganizerPassword(organizerId: string): Promise<{ ok: true; password: string } | { ok: false }> {
  const a = await admin();
  const db = await getDb();
  const org = await db.query.organizers.findFirst({ where: eq(schema.organizers.id, organizerId) });
  if (!org) return { ok: false };
  const password = randomToken(9).replace(/[-_]/g, "x");
  await db.update(schema.organizers).set({ passwordHash: await hashPassword(password) }).where(eq(schema.organizers.id, org.id));
  await db.delete(schema.organizerSessions).where(eq(schema.organizerSessions.organizerId, org.id));
  await audit(a.id, "Mot de passe réinitialisé", `${org.name} (${org.email})`);
  return { ok: true, password };
}
