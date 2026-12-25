import { and, asc, count, desc, eq, inArray, ne, sum } from "drizzle-orm";
import { getDb, schema } from "@/db";

/** Commission de la plateforme (exemple : 5 % des ventes payantes) */
export const COMMISSION_RATE = 0.05;

export type OrganizerEventSummary = {
  id: string;
  slug: string;
  title: string;
  start: string;
  venue: string;
  city: string;
  image: string;
  status: "draft" | "published";
  sold: number;
  capacity: number | null;
  revenue: number;
  entered: number;
};

/** Les événements d'un organisateur avec leurs chiffres clés */
export async function organizerEvents(organizerId: string): Promise<OrganizerEventSummary[]> {
  const db = await getDb();
  const rows = await db.query.events.findMany({
    where: eq(schema.events.organizerId, organizerId),
    with: { ticketTypes: true },
    orderBy: [asc(schema.events.start)],
  });
  if (!rows.length) return [];
  const slugs = rows.map((r) => r.slug);

  const tickets = await db
    .select({ slug: schema.tickets.eventSlug, status: schema.tickets.status, n: count() })
    .from(schema.tickets)
    .where(and(inArray(schema.tickets.eventSlug, slugs), ne(schema.tickets.status, "cancelled")))
    .groupBy(schema.tickets.eventSlug, schema.tickets.status);

  const revenue = await db
    .select({ slug: schema.orders.eventSlug, total: sum(schema.orders.total) })
    .from(schema.orders)
    .where(and(inArray(schema.orders.eventSlug, slugs), eq(schema.orders.status, "paid")))
    .groupBy(schema.orders.eventSlug);

  return rows.map((r) => {
    const t = tickets.filter((x) => x.slug === r.slug);
    const caps = r.ticketTypes.map((tt) => tt.capacity);
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      start: r.start,
      venue: r.venue,
      city: r.city,
      image: r.image,
      status: r.status,
      sold: t.reduce((a, x) => a + x.n, 0),
      capacity: caps.some((c) => c === null) ? null : caps.reduce<number>((a, c) => a + (c ?? 0), 0),
      revenue: Number(revenue.find((x) => x.slug === r.slug)?.total ?? 0),
      entered: t.find((x) => x.status === "used")?.n ?? 0,
    };
  });
}

/** Tout ce qu'il faut pour gérer un événement */
export async function eventDashboard(eventId: string) {
  const db = await getDb();
  const ev = await db.query.events.findFirst({
    where: eq(schema.events.id, eventId),
    with: { ticketTypes: { orderBy: [asc(schema.ticketTypes.position)] } },
  });
  if (!ev) return null;

  const perTier = await db
    .select({ tier: schema.tickets.tierName, status: schema.tickets.status, n: count() })
    .from(schema.tickets)
    .where(and(eq(schema.tickets.eventSlug, ev.slug), ne(schema.tickets.status, "cancelled")))
    .groupBy(schema.tickets.tierName, schema.tickets.status);

  const paidOrders = await db.query.orders.findMany({
    where: and(eq(schema.orders.eventSlug, ev.slug), eq(schema.orders.status, "paid")),
    with: { user: true, items: true },
    orderBy: [desc(schema.orders.paidAt)],
    limit: 12,
  });

  const [{ total }] = await db
    .select({ total: sum(schema.orders.total) })
    .from(schema.orders)
    .where(and(eq(schema.orders.eventSlug, ev.slug), eq(schema.orders.status, "paid")));

  const tiers = ev.ticketTypes.map((t) => {
    const rows = perTier.filter((x) => x.tier === t.name);
    return {
      id: t.id,
      name: t.name,
      detail: t.detail,
      price: t.price,
      capacity: t.capacity,
      sold: rows.reduce((a, x) => a + x.n, 0),
      entered: rows.find((x) => x.status === "used")?.n ?? 0,
    };
  });

  const revenue = Number(total ?? 0);
  return {
    ev,
    tiers,
    revenue,
    commission: Math.round(revenue * COMMISSION_RATE),
    sold: tiers.reduce((a, t) => a + t.sold, 0),
    entered: tiers.reduce((a, t) => a + t.entered, 0),
    orders: paidOrders.map((o) => ({
      ref: o.ref,
      buyer: [o.user.firstName, o.user.lastName].filter(Boolean).join(" "),
      tickets: o.items.reduce((a, i) => a + i.quantity, 0),
      total: o.total,
      paidAt: o.paidAt,
      method: o.paymentMethod,
    })),
  };
}
