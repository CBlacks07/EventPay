import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb, schema } from "@/db";
import { randomToken, sha256 } from "./security";

const COOKIE = "onva_org";
const SESSION_DAYS = 30;

export async function openOrganizerSession(organizerId: string) {
  const token = randomToken();
  const db = await getDb();
  await db.insert(schema.organizerSessions).values({
    id: sha256(token),
    organizerId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000),
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

/** L'organisateur connecté sur ce navigateur, ou null */
export async function currentOrganizer() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const session = await db.query.organizerSessions.findFirst({
    where: and(eq(schema.organizerSessions.id, sha256(token)), gt(schema.organizerSessions.expiresAt, new Date())),
  });
  if (!session) return null;
  const org = await db.query.organizers.findFirst({ where: eq(schema.organizers.id, session.organizerId) });
  // Un compte suspendu par l'équipe ne peut plus rien faire
  if (!org || org.status === "suspended") return null;
  return { id: org.id, name: org.name, email: org.email, status: org.status };
}

export async function closeOrganizerSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.organizerSessions).where(eq(schema.organizerSessions.id, sha256(token)));
  }
  store.delete(COOKIE);
}

/** L'événement, seulement s'il appartient à l'organisateur connecté */
export async function ownedEvent(organizerId: string, eventId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) return null;
  const db = await getDb();
  const ev = await db.query.events.findFirst({
    where: and(eq(schema.events.id, eventId), eq(schema.events.organizerId, organizerId)),
  });
  return ev ?? null;
}
