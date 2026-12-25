import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { randomToken, sha256 } from "./security";

// Comptes admin : totalement séparés des comptes organisateurs.
// Aucun écran du site ne permet de devenir admin : les comptes sont créés
// par l'équipe (voir src/db/seed.ts pour le tout premier).

const COOKIE = "onva_admin";
const SESSION_HOURS = 12;

export async function openAdminSession(adminId: string) {
  const token = randomToken();
  const db = await getDb();
  await db.insert(schema.adminSessions).values({
    id: sha256(token),
    adminId,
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

export async function currentAdmin() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const session = await db.query.adminSessions.findFirst({
    where: and(eq(schema.adminSessions.id, sha256(token)), gt(schema.adminSessions.expiresAt, new Date())),
  });
  if (!session) return null;
  const admin = await db.query.admins.findFirst({ where: eq(schema.admins.id, session.adminId) });
  return admin ? { id: admin.id, name: admin.name, email: admin.email } : null;
}

/** Pour les pages : renvoie l'admin connecté ou redirige vers la connexion */
export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/connexion");
  return admin;
}

export async function closeAdminSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.adminSessions).where(eq(schema.adminSessions.id, sha256(token)));
  }
  store.delete(COOKIE);
}

/** Note une action de l'équipe dans le journal */
export async function audit(adminId: string, action: string, target: string, details?: string) {
  const db = await getDb();
  await db.insert(schema.auditLogs).values({ adminId, action, target, details: details || null });
}
