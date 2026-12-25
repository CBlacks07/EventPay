import { count, desc, eq, ilike, inArray, ne, or, sum } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { COMMISSION_RATE } from "./organizer-data";

/** Chiffres de toute la plateforme */
export async function platformOverview() {
  const db = await getDb();
  const [paid] = await db
    .select({ n: count(), total: sum(schema.orders.total) })
    .from(schema.orders)
    .where(eq(schema.orders.status, "paid"));
  const tickets = await db
    .select({ status: schema.tickets.status, n: count() })
    .from(schema.tickets)
    .groupBy(schema.tickets.status);
  const orgs = await db
    .select({ status: schema.organizers.status, n: count() })
    .from(schema.organizers)
    .groupBy(schema.organizers.status);
  const evs = await db.select({ status: schema.events.status, n: count() }).from(schema.events).groupBy(schema.events.status);
  const [customers] = await db.select({ n: count() }).from(schema.users);
  const revenue = Number(paid.total ?? 0);
  const t = (s: string) => tickets.find((x) => x.status === s)?.n ?? 0;
  return {
    revenue,
    commission: Math.round(revenue * COMMISSION_RATE),
    orders: paid.n,
    ticketsSold: t("valid") + t("used"),
    ticketsUsed: t("used"),
    ticketsCancelled: t("cancelled"),
    organizersPending: orgs.find((o) => o.status === "pending")?.n ?? 0,
    organizersTotal: orgs.reduce((a, o) => a + o.n, 0),
    eventsLive: evs.find((e) => e.status === "published")?.n ?? 0,
    eventsTotal: evs.reduce((a, e) => a + e.n, 0),
    customers: customers.n,
  };
}

export async function listOrganizers(status?: "pending" | "approved" | "suspended") {
  const db = await getDb();
  const rows = await db.query.organizers.findMany({
    where: status ? eq(schema.organizers.status, status) : undefined,
    with: { events: true },
    orderBy: [desc(schema.organizers.createdAt)],
  });
  return rows.map((o) => ({
    id: o.id,
    name: o.name,
    email: o.email,
    phone: o.phone,
    status: o.status,
    createdAt: o.createdAt,
    events: o.events.length,
    live: o.events.filter((e) => e.status === "published").length,
  }));
}

export async function listAllEvents() {
  const db = await getDb();
  const rows = await db.query.events.findMany({ with: { organizer: true }, orderBy: [desc(schema.events.start)] });
  const sold = await db
    .select({ slug: schema.tickets.eventSlug, n: count() })
    .from(schema.tickets)
    .where(ne(schema.tickets.status, "cancelled"))
    .groupBy(schema.tickets.eventSlug);
  return rows.map((e) => ({
    id: e.id,
    slug: e.slug,
    title: e.title,
    start: e.start,
    city: e.city,
    status: e.status,
    blockedReason: e.blockedReason,
    organizer: e.organizer.name,
    organizerStatus: e.organizer.status,
    sold: sold.find((s) => s.slug === e.slug)?.n ?? 0,
  }));
}

/**
 * Recherche d'une commande par : numéro de commande (P782FD), code de ticket
 * (P782FD-1) ou numéro de téléphone du client (90123456).
 */
export async function searchOrders(query: string) {
  const q = query.trim().toUpperCase().replace(/\s+/g, "");
  const db = await getDb();
  let orderIds: string[] = [];

  if (/^\d{8}$/.test(q)) {
    const user = await db.query.users.findFirst({ where: eq(schema.users.phone, q) });
    if (user) orderIds = (await db.query.orders.findMany({ where: eq(schema.orders.userId, user.id) })).map((o) => o.id);
  } else if (q.length >= 4) {
    const ref = q.split("-")[0];
    const byRef = await db.query.orders.findMany({ where: eq(schema.orders.ref, ref) });
    orderIds = byRef.map((o) => o.id);
  }
  if (!orderIds.length) return [];
  return orderDetails(orderIds);
}

/** Ticket papier retrouvé par son code imprimé (ex. 7KQ2M9XA) */
export async function searchPaperTicket(query: string) {
  const q = query.trim().toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9]{8}$/.test(q)) return null;
  const db = await getDb();
  const t = await db.query.tickets.findFirst({ where: eq(schema.tickets.code, q), with: { batch: true, reseller: true } });
  if (!t || !t.batchId) return null;
  const ev = await db.query.events.findFirst({ where: eq(schema.events.slug, t.eventSlug) });
  return {
    id: t.id,
    code: t.code,
    serial: t.serial,
    tier: t.tierName,
    status: t.status,
    usedAt: t.usedAt,
    returned: !!t.returnedAt,
    batchCancelled: !!t.batch?.cancelledAt,
    reseller: t.reseller?.name ?? null,
    event: ev?.title ?? t.eventSlug,
  };
}

export async function recentOrders(limit = 15) {
  const db = await getDb();
  const rows = await db.query.orders.findMany({
    where: ne(schema.orders.status, "pending"),
    orderBy: [desc(schema.orders.createdAt)],
    limit,
  });
  return orderDetails(rows.map((r) => r.id));
}

async function orderDetails(ids: string[]) {
  if (!ids.length) return [];
  const db = await getDb();
  const rows = await db.query.orders.findMany({
    where: inArray(schema.orders.id, ids),
    with: { user: true, tickets: true, items: true },
    orderBy: [desc(schema.orders.createdAt)],
  });
  const evs = await db.query.events.findMany({ where: inArray(schema.events.slug, [...new Set(rows.map((r) => r.eventSlug))]) });
  return rows.map((o) => ({
      id: o.id,
      ref: o.ref,
      status: o.status,
      total: o.total,
      method: o.paymentMethod,
      createdAt: o.createdAt,
      paidAt: o.paidAt,
      event: evs.find((e) => e.slug === o.eventSlug)?.title ?? o.eventSlug,
      customer: { id: o.user.id, name: [o.user.firstName, o.user.lastName].filter(Boolean).join(" "), phone: o.user.phone },
      tickets: o.tickets
        .sort((a, b) => a.code.localeCompare(b.code, "fr", { numeric: true }))
        .map((t) => ({ id: t.id, code: t.code, tier: t.tierName, holder: t.holderName, status: t.status, usedAt: t.usedAt })),
  }));
}

export async function listCustomers(query: string) {
  const db = await getDb();
  const q = query.trim();
  const rows = await db.query.users.findMany({
    where: q
      ? or(
          ilike(schema.users.phone, `%${q.replace(/\D/g, "") || q}%`),
          ilike(schema.users.firstName, `%${q}%`),
          ilike(schema.users.lastName, `%${q}%`),
          ilike(schema.users.email, `%${q}%`),
        )
      : undefined,
    with: { orders: true },
    orderBy: [desc(schema.users.createdAt)],
    limit: 50,
  });
  return rows.map((u) => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName ?? "",
    email: u.email ?? "",
    phone: u.phone,
    createdAt: u.createdAt,
    orders: u.orders.filter((o) => o.status === "paid").length,
    spent: u.orders.filter((o) => o.status === "paid").reduce((a, o) => a + o.total, 0),
  }));
}

export async function auditTrail(limit = 100) {
  const db = await getDb();
  return db.query.auditLogs.findMany({
    with: { admin: true },
    orderBy: [desc(schema.auditLogs.createdAt)],
    limit,
  });
}

