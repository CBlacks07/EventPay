import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb, schema } from "@/db";
import { randomToken, sha256 } from "./security";

// Sessions des agents de contrôle : chaque session ne vaut que pour UN événement,
// ouverte avec le code d'accès que l'organisateur a généré pour cet événement.

const COOKIE = "onva_staff";
const SESSION_HOURS = 16; // une soirée de contrôle

export async function openStaffSession(eventSlug: string) {
  const token = randomToken();
  const db = await getDb();
  await db.insert(schema.staffSessions).values({
    id: sha256(token),
    eventSlug,
    expiresAt: new Date(Date.now() + SESSION_HOURS * 3600_000),
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

/** L'événement que cette session a le droit de contrôler (ou null) */
export async function staffSessionEvent(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const found = await db.query.staffSessions.findFirst({
    where: and(eq(schema.staffSessions.id, sha256(token)), gt(schema.staffSessions.expiresAt, new Date())),
  });
  return found?.eventSlug ?? null;
}

export async function closeStaffSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.staffSessions).where(eq(schema.staffSessions.id, sha256(token)));
  }
  store.delete(COOKIE);
}
