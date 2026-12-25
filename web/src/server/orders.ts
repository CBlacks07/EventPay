import { and, count, eq, inArray, ne } from "drizzle-orm";
import QRCode from "qrcode";
import { getDb, schema } from "@/db";
import { getEventForSale } from "./catalog";
import { matchesHash, orderRef, randomToken, sha256 } from "./security";

const MAX_PER_TIER = 10;

export type OrderInput = {
  slug: string;
  quantities: number[];
  firstName: string;
  lastName?: string;
  phone: string;
  email?: string;
};

export type IssuedTicket = { code: string; tierName: string; holderName: string; status: string; qrSvg: string };

/**
 * Recalcule le panier côté serveur à partir des tarifs officiels :
 * le navigateur n'envoie que des quantités, jamais de prix.
 */
export async function priceCart(slug: string, quantities: number[]) {
  const found = await getEventForSale(slug);
  if (!found) return null;
  const lines = found.tiers
    .map((t, i) => ({ tier: t, qty: Math.max(0, Math.min(MAX_PER_TIER, Math.floor(quantities[i] ?? 0))) }))
    .filter((l) => l.qty > 0);
  // Plus assez de places sur un tarif : on refuse plutôt que de survendre
  if (lines.some((l) => l.tier.capacity !== null && l.tier.sold + l.qty > l.tier.capacity)) return null;
  const total = lines.reduce((sum, l) => sum + l.qty * l.tier.price, 0);
  return { ev: found.ev, lines, total, count: lines.reduce((n, l) => n + l.qty, 0) };
}

/** Crée (ou met à jour) le compte et la commande « en attente » */
export async function createOrder(input: OrderInput) {
  const cart = await priceCart(input.slug, input.quantities);
  if (!cart || cart.count === 0) return null;

  const db = await getDb();
  const accessToken = randomToken();

  const order = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(schema.users)
      .values({ phone: input.phone, firstName: input.firstName, lastName: input.lastName, email: input.email })
      .onConflictDoUpdate({
        target: schema.users.phone,
        set: { firstName: input.firstName, lastName: input.lastName, email: input.email },
      })
      .returning();

    const [created] = await tx
      .insert(schema.orders)
      .values({
        ref: orderRef(),
        userId: user.id,
        eventSlug: cart.ev.slug,
        total: cart.total,
        accessHash: sha256(accessToken),
      })
      .returning();

    await tx.insert(schema.orderItems).values(
      cart.lines.map((l) => ({ orderId: created.id, tierName: l.tier.name, unitPrice: l.tier.price, quantity: l.qty })),
    );
    return created;
  });

  return { order, accessToken, total: cart.total };
}

/**
 * Passe la commande à « payée » et émet les tickets.
 * La condition `status = 'pending'` rend l'opération sûre : deux confirmations
 * simultanées ne peuvent pas créer deux fois les tickets.
 */
export async function markPaidAndIssue(
  orderId: string,
  method: "flooz" | "mixx" | "free",
): Promise<"issued" | "already_done" | "sold_out"> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const pending = await tx.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
    if (!pending || pending.status !== "pending") return "already_done";

    // Dernière vérification des places, juste avant d'émettre les tickets
    const ev = await tx.query.events.findFirst({ where: eq(schema.events.slug, pending.eventSlug), with: { ticketTypes: true } });
    const wanted = await tx.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, orderId) });
    for (const item of wanted) {
      const type = ev?.ticketTypes.find((t) => t.name === item.tierName);
      if (!type || type.capacity === null) continue;
      const [{ n }] = await tx
        .select({ n: count() })
        .from(schema.tickets)
        .where(
          and(
            eq(schema.tickets.eventSlug, pending.eventSlug),
            eq(schema.tickets.tierName, item.tierName),
            ne(schema.tickets.status, "cancelled"),
          ),
        );
      if (n + item.quantity > type.capacity) {
        await tx.update(schema.orders).set({ status: "failed" }).where(eq(schema.orders.id, orderId));
        return "sold_out";
      }
    }

    const [paid] = await tx
      .update(schema.orders)
      .set({ status: "paid", paymentMethod: method, paidAt: new Date() })
      .where(and(eq(schema.orders.id, orderId), eq(schema.orders.status, "pending")))
      .returning();
    if (!paid) return "already_done";

    const user = await tx.query.users.findFirst({ where: eq(schema.users.id, paid.userId) });
    const items = await tx.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, paid.id) });
    const holder = [user?.firstName, user?.lastName].filter(Boolean).join(" ");

    let n = 0;
    const rows = items.flatMap((item) =>
      Array.from({ length: item.quantity }, () => ({
        token: randomToken(16),
        code: `${paid.ref}-${++n}`,
        orderId: paid.id,
        eventSlug: paid.eventSlug,
        tierName: item.tierName,
        holderName: holder,
      })),
    );
    if (rows.length) await tx.insert(schema.tickets).values(rows);
    return "issued";
  });
}

/** Vérifie le code secret d'une commande (sans révéler si elle existe) */
export async function findOrderWithAccess(orderId: string, accessToken: string) {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return null;
  const db = await getDb();
  const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!order || !matchesHash(accessToken, order.accessHash)) return null;
  return order;
}

async function toIssued(rows: (typeof schema.tickets.$inferSelect)[]): Promise<IssuedTicket[]> {
  return Promise.all(
    rows.map(async (t) => ({
      code: t.code,
      tierName: t.tierName,
      holderName: t.holderName,
      status: t.status,
      qrSvg: await QRCode.toString(t.token, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#09090b", light: "#0000" } }),
    })),
  );
}

export async function ticketsForOrder(orderId: string) {
  const db = await getDb();
  const rows = await db.query.tickets.findMany({
    where: eq(schema.tickets.orderId, orderId),
    orderBy: (t, { asc }) => [asc(t.createdAt), asc(t.code)],
  });
  return toIssued(rows);
}

/** Toutes les commandes payées accessibles depuis cet appareil, avec leurs tickets */
export async function ordersForDevice(entries: { orderId: string; token: string }[]) {
  const checked = (await Promise.all(entries.map((e) => findOrderWithAccess(e.orderId, e.token)))).filter(
    (o): o is NonNullable<typeof o> => o !== null && ["paid", "cancelled", "refunded"].includes(o.status) && o.paidAt !== null,
  );
  if (!checked.length) return [];

  const db = await getDb();
  const all = await db.query.tickets.findMany({
    where: inArray(
      schema.tickets.orderId,
      checked.map((o) => o.id),
    ),
  });
  return Promise.all(
    checked.map(async (o) => ({
      ref: o.ref,
      status: o.status,
      eventSlug: o.eventSlug,
      total: o.total,
      paidAt: o.paidAt,
      tickets: await toIssued(all.filter((t) => t.orderId === o.id).sort((a, b) => a.code.localeCompare(b.code, "fr", { numeric: true }))),
    })),
  );
}
