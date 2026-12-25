import { and, asc, eq, isNotNull, ne } from "drizzle-orm";
import { getDb, schema } from "@/db";

// Tickets papier : le site crée les codes, l'imprimeur les imprime,
// les revendeurs les vendent en dépôt-vente, le scanner les contrôle.

export const serialLabel = (n: number | null) => (n === null ? "" : `N° ${String(n).padStart(4, "0")}`);

/** Tout ce qu'il faut pour la page « Tickets papier » d'un événement */
export async function paperOverview(eventId: string, organizerId: string) {
  const db = await getDb();
  const ev = await db.query.events.findFirst({
    where: eq(schema.events.id, eventId),
    with: { ticketTypes: { orderBy: [asc(schema.ticketTypes.position)] } },
  });
  if (!ev) return null;

  const [allTickets, batches, resellers, payments] = await Promise.all([
    db.query.tickets.findMany({ where: eq(schema.tickets.eventSlug, ev.slug) }),
    db.query.ticketBatches.findMany({ where: eq(schema.ticketBatches.eventId, ev.id), orderBy: [asc(schema.ticketBatches.firstSerial)] }),
    db.query.resellers.findMany({ where: eq(schema.resellers.organizerId, organizerId), orderBy: [asc(schema.resellers.name)] }),
    db.query.resellerPayments.findMany({ where: eq(schema.resellerPayments.eventSlug, ev.slug) }),
  ]);

  // Places restantes par tarif (en ligne + papier, hors annulés)
  const tiers = ev.ticketTypes.map((t) => {
    const taken = allTickets.filter((x) => x.tierName === t.name && x.status !== "cancelled").length;
    return { name: t.name, price: t.price, capacity: t.capacity, left: t.capacity === null ? null : Math.max(0, t.capacity - taken) };
  });

  const paper = allTickets.filter((t) => t.batchId);
  const priceOfBatch = new Map(batches.map((b) => [b.id, b.unitPrice]));

  const batchRows = batches.map((b) => {
    const ts = paper.filter((t) => t.batchId === b.id);
    return {
      id: b.id,
      tierName: b.tierName,
      unitPrice: b.unitPrice,
      quantity: b.quantity,
      from: b.firstSerial,
      to: b.firstSerial + b.quantity - 1,
      cancelled: !!b.cancelledAt,
      unassigned: ts.filter((t) => !t.resellerId && t.status === "valid").length,
      entered: ts.filter((t) => t.status === "used").length,
    };
  });

  // Compte de chaque revendeur pour cet événement
  const accounts = resellers
    .map((r) => {
      const ts = paper.filter((t) => t.resellerId === r.id);
      const returned = ts.filter((t) => t.returnedAt);
      const owedTickets = ts.filter((t) => !t.returnedAt);
      const due = owedTickets.reduce((sum, t) => sum + (priceOfBatch.get(t.batchId!) ?? 0), 0);
      const paid = payments.filter((p) => p.resellerId === r.id).reduce((s, p) => s + p.amount, 0);
      const serials = ts.map((t) => t.serial ?? 0).sort((a, b) => a - b);
      return {
        id: r.id,
        name: r.name,
        phone: r.phone,
        place: r.place,
        received: ts.length,
        returned: returned.length,
        owed: owedTickets.length,
        entered: ts.filter((t) => t.status === "used").length,
        due,
        paid,
        remaining: due - paid,
        ranges: toRanges(serials),
      };
    });

  const totals = {
    printed: paper.length,
    entered: paper.filter((t) => t.status === "used").length,
    due: accounts.reduce((s, a) => s + a.due, 0),
    paid: accounts.reduce((s, a) => s + a.paid, 0),
  };

  return { ev, tiers, batches: batchRows, accounts, totals };
}

/** [1,2,3,7,8] → « 0001-0003, 0007-0008 » : pour savoir quels carnets a chaque revendeur */
function toRanges(nums: number[]) {
  const out: string[] = [];
  let start: number | null = null;
  let prev = 0;
  const pad = (n: number) => String(n).padStart(4, "0");
  for (const n of nums) {
    if (start === null) start = n;
    else if (n !== prev + 1) {
      out.push(start === prev ? pad(start) : `${pad(start)} à ${pad(prev)}`);
      start = n;
    }
    prev = n;
  }
  if (start !== null) out.push(start === prev ? pad(start) : `${pad(start)} à ${pad(prev)}`);
  return out;
}

/** Les tickets d'un lot, avec le contenu de leur QR code (pour l'imprimeur) */
export async function batchForPrint(batchId: string, organizerId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(batchId)) return null;
  const db = await getDb();
  const batch = await db.query.ticketBatches.findFirst({ where: eq(schema.ticketBatches.id, batchId) });
  if (!batch) return null;
  const ev = await db.query.events.findFirst({
    where: and(eq(schema.events.id, batch.eventId), eq(schema.events.organizerId, organizerId)),
  });
  if (!ev) return null;
  const tickets = await db.query.tickets.findMany({
    where: and(eq(schema.tickets.batchId, batch.id), isNotNull(schema.tickets.serial), ne(schema.tickets.status, "cancelled")),
    orderBy: [asc(schema.tickets.serial)],
  });
  return { batch, ev, tickets };
}
