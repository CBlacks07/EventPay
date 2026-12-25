"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { eventTag, EVENTS_TAG } from "./catalog";
import { rememberDeviceOrder } from "./device-orders";
import { createOrder, findOrderWithAccess, markPaidAndIssue, ticketsForOrder, type IssuedTicket } from "./orders";

// Mode démo : tant qu'aucun prestataire de paiement n'est branché,
// la confirmation est simulée. En production, mettre PAYMENTS_MODE=live
// désactive complètement cette simulation.
const DEMO_PAYMENTS = process.env.PAYMENTS_MODE !== "live";

const orderSchema = z.object({
  slug: z.string().min(1).max(100),
  quantities: z.array(z.number().int().min(0).max(10)).min(1).max(10),
  firstName: z.string().trim().min(1, "Indique ton prénom, il sera écrit sur le ticket.").max(60),
  lastName: z.string().trim().max(60).optional(),
  phone: z.string().regex(/^\d{8}$/, "Le numéro doit avoir 8 chiffres, par exemple 90 12 34 56."),
  email: z.union([z.literal(""), z.email("Cette adresse email n'a pas l'air complète.").max(120)]).optional(),
});

type Fail = { ok: false; error: string };

const SOLD_OUT = "Désolé, les dernières places viennent de partir. Aucun paiement n'a été pris.";

/** Les places restantes ont changé : on rafraîchit les pages de l'événement */
function refreshStock(slug: string) {
  updateTag(eventTag(slug));
  updateTag(EVENTS_TAG);
}
export type PlaceOrderResult =
  | Fail
  | { ok: true; orderId: string; accessToken: string; ref: string; total: number; tickets: IssuedTicket[] | null };

/** Étape 1 : enregistre le compte et la commande. Les événements gratuits sont confirmés tout de suite. */
export async function placeOrder(input: z.input<typeof orderSchema>): Promise<PlaceOrderResult> {
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Informations invalides." };

  const { email, lastName, ...rest } = parsed.data;
  const created = await createOrder({ ...rest, lastName: lastName || undefined, email: email || undefined });
  if (!created) return { ok: false, error: "Ces places ne sont plus disponibles. Reviens à l'événement pour en choisir d'autres." };

  const { order, accessToken, total } = created;
  let tickets: IssuedTicket[] | null = null;
  if (total === 0) {
    const issued = await markPaidAndIssue(order.id, "free");
    if (issued === "sold_out") return { ok: false, error: SOLD_OUT };
    refreshStock(order.eventSlug);
    await rememberDeviceOrder({ orderId: order.id, token: accessToken });
    tickets = await ticketsForOrder(order.id);
  }
  return { ok: true, orderId: order.id, accessToken, ref: order.ref, total, tickets };
}

const confirmSchema = z.object({
  orderId: z.string().uuid(),
  accessToken: z.string().min(20).max(100),
  method: z.enum(["flooz", "mixx"]),
});

/** Étape 2 (démo) : simule la confirmation du prestataire Mobile Money */
export async function confirmDemoPayment(
  input: z.input<typeof confirmSchema>,
): Promise<Fail | { ok: true; tickets: IssuedTicket[] }> {
  if (!DEMO_PAYMENTS) return { ok: false, error: "Le paiement de démonstration est désactivé." };
  const parsed = confirmSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Commande introuvable." };

  const order = await findOrderWithAccess(parsed.data.orderId, parsed.data.accessToken);
  if (!order) return { ok: false, error: "Commande introuvable." };
  if (order.status === "failed" || order.status === "cancelled") return { ok: false, error: SOLD_OUT };
  if (order.status !== "paid") {
    // Ne passe à « payée » qu'une seule fois, même si on clique deux fois
    const issued = await markPaidAndIssue(order.id, parsed.data.method);
    if (issued === "sold_out") return { ok: false, error: SOLD_OUT };
    refreshStock(order.eventSlug);
  }
  await rememberDeviceOrder({ orderId: order.id, token: parsed.data.accessToken });
  return { ok: true, tickets: await ticketsForOrder(order.id) };
}
