import { and, asc, count, eq, inArray, ne, type SQL } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb, schema } from "@/db";
import type { EventDetails, Tier } from "@/data/event-details";
import type { Category, EventItem } from "@/data/events";
import { addDays, todayKey } from "@/lib/site";

// Lecture du catalogue depuis la base.
// Les fonctions « publiques » sont mises en cache (pages rapides) et
// invalidées par étiquette quand un organisateur modifie ou qu'un ticket est vendu.

export const EVENTS_TAG = "events";
export const eventTag = (slug: string) => `event:${slug}`;

type EventRow = typeof schema.events.$inferSelect;
type TierRow = typeof schema.ticketTypes.$inferSelect;

export type TierWithStock = Tier & { id: string; capacity: number | null; sold: number };

/** Tickets émis (hors annulés) par tarif, pour une liste d'événements */
async function soldByTier(slugs: string[]) {
  if (!slugs.length) return new Map<string, number>();
  const db = await getDb();
  const rows = await db
    .select({ slug: schema.tickets.eventSlug, tier: schema.tickets.tierName, n: count() })
    .from(schema.tickets)
    .where(and(inArray(schema.tickets.eventSlug, slugs), ne(schema.tickets.status, "cancelled")))
    .groupBy(schema.tickets.eventSlug, schema.tickets.tierName);
  return new Map(rows.map((r) => [`${r.slug}|${r.tier}`, r.n]));
}

function withStock(slug: string, tiers: TierRow[], sold: Map<string, number>): TierWithStock[] {
  return tiers.map((t) => {
    const n = sold.get(`${slug}|${t.name}`) ?? 0;
    const left = t.capacity === null ? null : Math.max(0, t.capacity - n);
    const status: Tier["status"] =
      left === 0 ? "soldout" : left !== null && left <= Math.max(10, Math.round((t.capacity ?? 0) * 0.15)) ? "few" : "available";
    return { id: t.id, name: t.name, detail: t.detail, price: t.price, capacity: t.capacity, sold: n, status, left: left ?? undefined };
  });
}

function toItem(e: EventRow, tiers: TierWithStock[]): EventItem {
  const open = tiers.filter((t) => t.status !== "soldout");
  const prices = (open.length ? open : tiers).map((t) => t.price);
  // Complet si plus rien ; presque complet si tous les tarifs encore ouverts sont presque épuisés
  const soldout = tiers.length > 0 && open.length === 0;
  const few = !soldout && open.length > 0 && open.every((t) => t.status === "few");
  return {
    stock: soldout ? "soldout" : few ? "few" : undefined,
    left: few ? open.reduce((s, t) => s + (t.left ?? 0), 0) : undefined,
    slug: e.slug,
    title: e.title,
    category: e.category as Category,
    venue: e.venue,
    city: e.city,
    start: e.start,
    image: e.image,
    priceFrom: prices.length ? Math.min(...prices) : 0,
    popular: e.popular,
  };
}

async function loadEvents(where?: SQL) {
  const db = await getDb();
  const rows = await db.query.events.findMany({
    where,
    with: { ticketTypes: { orderBy: [asc(schema.ticketTypes.position)] }, organizer: true },
    orderBy: [asc(schema.events.start)],
  });
  const sold = await soldByTier(rows.map((r) => r.slug));
  return rows.map((r) => ({ row: r, tiers: withStock(r.slug, r.ticketTypes, sold) }));
}

/** Tous les événements publiés, du plus proche au plus lointain */
export async function listPublishedEvents(): Promise<EventItem[]> {
  "use cache";
  cacheTag(EVENTS_TAG);
  const list = await loadEvents(eq(schema.events.status, "published"));
  return list.map(({ row, tiers }) => toItem(row, tiers));
}

/**
 * Ce que montre l'accueil : les événements à venir et ceux des 9 prochains jours.
 * Recalculé au moins chaque heure, pour suivre la date du jour.
 */
export async function getHomeData() {
  "use cache";
  cacheTag(EVENTS_TAG);
  cacheLife("hours");
  const today = todayKey();
  const upcoming = (await listPublishedEvents()).filter((e) => e.start >= today);
  const end = addDays(today, 9);
  return { today, upcoming, week: upcoming.filter((e) => e.start < end) };
}

/** Un événement publié avec ses détails et la disponibilité de ses tarifs */
export async function getPublicEvent(slug: string): Promise<{ ev: EventItem; details: EventDetails } | null> {
  "use cache";
  cacheTag(EVENTS_TAG, eventTag(slug));
  const [found] = await loadEvents(and(eq(schema.events.slug, slug), eq(schema.events.status, "published")));
  if (!found) return null;
  const db = await getDb();
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.events)
    .where(and(eq(schema.events.organizerId, found.row.organizerId), eq(schema.events.status, "published")));
  return {
    ev: toItem(found.row, found.tiers),
    details: {
      organizer: found.row.organizer.name,
      organizerEvents: n,
      about: found.row.about,
      program: found.row.program,
      tiers: found.tiers,
      adultsOnly: found.row.adultsOnly,
    },
  };
}

/** Même catégorie d'abord, puis les plus proches dans le temps */
export async function getRelated(ev: EventItem, n = 3) {
  const all = await listPublishedEvents();
  return all
    .filter((o) => o.slug !== ev.slug)
    .sort((a, b) => (a.category === ev.category ? 0 : 1) - (b.category === ev.category ? 0 : 1) || a.start.localeCompare(b.start))
    .slice(0, n);
}

/** Version non mise en cache, pour vendre : les places restantes doivent être exactes */
export async function getEventForSale(slug: string) {
  const [found] = await loadEvents(and(eq(schema.events.slug, slug), eq(schema.events.status, "published")));
  return found ? { ev: toItem(found.row, found.tiers), tiers: found.tiers } : null;
}

/** Titre d'un événement, publié ou non (pour le scanner, Mes tickets…) */
export async function getEventTitles(slugs: string[]) {
  if (!slugs.length) return new Map<string, EventItem>();
  const db = await getDb();
  const rows = await db.query.events.findMany({ where: inArray(schema.events.slug, slugs), with: { ticketTypes: true } });
  return new Map(rows.map((r) => [r.slug, toItem(r, withStock(r.slug, r.ticketTypes, new Map()))]));
}
