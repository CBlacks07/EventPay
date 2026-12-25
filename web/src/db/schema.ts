import { relations } from "drizzle-orm";
import { boolean, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

/* ---------- Organisateurs et catalogue ---------- */

export const eventStatus = pgEnum("event_status", ["draft", "published"]);
/** pending : en attente de validation par l'équipe ; suspended : compte bloqué */
export const organizerStatus = pgEnum("organizer_status", ["pending", "approved", "suspended"]);

export const organizers = pgTable("organizers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  passwordHash: text("password_hash").notNull(),
  status: organizerStatus("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const organizerSessions = pgTable("organizer_sessions", {
  id: text("id").primaryKey(), // empreinte SHA-256 du jeton
  organizerId: uuid("organizer_id")
    .notNull()
    .references(() => organizers.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(), // ne change plus après création (liens partagés, tickets)
  organizerId: uuid("organizer_id")
    .notNull()
    .references(() => organizers.id),
  title: text("title").notNull(),
  category: text("category").notNull(),
  venue: text("venue").notNull(),
  city: text("city").notNull(),
  /** Heure locale de Lomé (GMT), ex. 2026-12-04T22:00 */
  start: text("start").notNull(),
  image: text("image").notNull(),
  about: text("about").notNull().default(""),
  program: text("program").array().notNull().default([]),
  adultsOnly: boolean("adults_only").notNull().default(false),
  status: eventStatus("status").notNull().default("draft"),
  popular: boolean("popular").notNull().default(false),
  /** Empreinte du code d'accès des agents de contrôle */
  staffCodeHash: text("staff_code_hash"),
  /** Bloqué par l'équipe : motif affiché à l'organisateur, remise en ligne impossible */
  blockedReason: text("blocked_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const ticketTypes = pgTable("ticket_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id")
    .notNull()
    .references(() => events.id),
  name: text("name").notNull(),
  detail: text("detail").notNull().default(""),
  price: integer("price").notNull(), // FCFA
  /** Nombre de places ; null = illimité */
  capacity: integer("capacity"),
  position: integer("position").notNull().default(0),
});

/* ---------- Ventes ---------- */

export const orderStatus = pgEnum("order_status", ["pending", "paid", "failed", "cancelled", "refunded"]);
export const ticketStatus = pgEnum("ticket_status", ["valid", "used", "cancelled"]);

/** Un compte = un numéro de téléphone (créé au premier achat) */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  phone: text("phone").notNull().unique(), // format national, 8 chiffres
  firstName: text("first_name").notNull(),
  lastName: text("last_name"),
  email: text("email"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  ref: text("ref").notNull().unique(), // numéro de commande lisible, ex. MBF2DD
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  eventSlug: text("event_slug").notNull(),
  status: orderStatus("status").notNull().default("pending"),
  total: integer("total").notNull(), // en FCFA
  paymentMethod: text("payment_method"), // flooz | mixx | free
  /** Empreinte (SHA-256) du code secret qui donne accès à la commande */
  accessHash: text("access_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
});

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id),
  tierName: text("tier_name").notNull(),
  unitPrice: integer("unit_price").notNull(),
  quantity: integer("quantity").notNull(),
});

export const tickets = pgTable("tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Valeur aléatoire contenue dans le QR code (aucune donnée personnelle) */
  token: text("token").notNull().unique(),
  code: text("code").notNull().unique(), // ex. MBF2DD-1 (en ligne) ou 7KQ2M9XA (papier), lisible par un humain
  /** Commande en ligne ; vide pour un ticket papier */
  orderId: uuid("order_id").references(() => orders.id),
  eventSlug: text("event_slug").notNull(),
  tierName: text("tier_name").notNull(),
  holderName: text("holder_name").notNull(),
  status: ticketStatus("status").notNull().default("valid"),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  /* --- Tickets papier --- */
  batchId: uuid("batch_id").references(() => ticketBatches.id),
  /** Numéro imprimé (N° 0042), unique dans l'événement : sert à répartir les carnets */
  serial: integer("serial"),
  resellerId: uuid("reseller_id").references(() => resellers.id),
  /** Invendu rendu par le revendeur (il ne le doit donc pas) */
  returnedAt: timestamp("returned_at", { withTimezone: true }),
}, (t) => [
  // Deux tickets papier d'un même événement ne peuvent pas porter le même numéro
  uniqueIndex("tickets_event_serial_unique").on(t.eventSlug, t.serial),
]);

/** Un lot de tickets papier : codes créés par le site, imprimés par l'imprimeur */
export const ticketBatches = pgTable("ticket_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id")
    .notNull()
    .references(() => events.id),
  eventSlug: text("event_slug").notNull(),
  tierName: text("tier_name").notNull(),
  /** Prix du tarif au moment de la création : base du compte des revendeurs */
  unitPrice: integer("unit_price").notNull(),
  quantity: integer("quantity").notNull(),
  firstSerial: integer("first_serial").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
});

/** Points de vente et revendeurs d'un organisateur (dépôt-vente) */
export const resellers = pgTable("resellers", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizerId: uuid("organizer_id")
    .notNull()
    .references(() => organizers.id),
  name: text("name").notNull(),
  phone: text("phone"),
  place: text("place"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Argent remis par un revendeur à l'organisateur, pour un événement */
export const resellerPayments = pgTable("reseller_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  resellerId: uuid("reseller_id")
    .notNull()
    .references(() => resellers.id),
  eventSlug: text("event_slug").notNull(),
  amount: integer("amount").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const scanResult = pgEnum("scan_result", ["valid", "already_used", "wrong_event", "cancelled", "unknown"]);

/** Journal de tous les scans à l'entrée (utile pour repérer les tentatives de fraude) */
export const scans = pgTable("scans", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: uuid("ticket_id").references(() => tickets.id),
  eventSlug: text("event_slug").notNull(),
  result: scanResult("result").notNull(),
  scannedAt: timestamp("scanned_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Sessions des agents de contrôle (empreinte du jeton, jamais le jeton lui-même) */
export const staffSessions = pgTable("staff_sessions", {
  id: text("id").primaryKey(),
  /** Une session de contrôle ne vaut que pour un événement */
  eventSlug: text("event_slug"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/* ---------- Administration ---------- */

export const admins = pgTable("admins", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const adminSessions = pgTable("admin_sessions", {
  id: text("id").primaryKey(), // empreinte SHA-256 du jeton
  adminId: uuid("admin_id")
    .notNull()
    .references(() => admins.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/** Journal des actions de l'équipe : qui a fait quoi, sur quoi, et pourquoi */
export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  adminId: uuid("admin_id").references(() => admins.id),
  action: text("action").notNull(),
  target: text("target").notNull(),
  details: text("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const organizersRelations = relations(organizers, ({ many }) => ({ events: many(events) }));
export const eventsRelations = relations(events, ({ one, many }) => ({
  organizer: one(organizers, { fields: [events.organizerId], references: [organizers.id] }),
  ticketTypes: many(ticketTypes),
}));
export const ticketTypesRelations = relations(ticketTypes, ({ one }) => ({
  event: one(events, { fields: [ticketTypes.eventId], references: [events.id] }),
}));

export const usersRelations = relations(users, ({ many }) => ({ orders: many(orders) }));
export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  admin: one(admins, { fields: [auditLogs.adminId], references: [admins.id] }),
}));
export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  items: many(orderItems),
  tickets: many(tickets),
}));
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));
export const ticketsRelations = relations(tickets, ({ one }) => ({
  order: one(orders, { fields: [tickets.orderId], references: [orders.id] }),
  batch: one(ticketBatches, { fields: [tickets.batchId], references: [ticketBatches.id] }),
  reseller: one(resellers, { fields: [tickets.resellerId], references: [resellers.id] }),
}));
export const ticketBatchesRelations = relations(ticketBatches, ({ many }) => ({ tickets: many(tickets) }));
export const resellersRelations = relations(resellers, ({ many }) => ({ tickets: many(tickets), payments: many(resellerPayments) }));
export const resellerPaymentsRelations = relations(resellerPayments, ({ one }) => ({
  reseller: one(resellers, { fields: [resellerPayments.resellerId], references: [resellers.id] }),
}));
