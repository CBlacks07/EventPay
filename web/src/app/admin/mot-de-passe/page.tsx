import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminPasswordForm } from "@/components/admin/password-form";
import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/server/admin-auth";

export const metadata: Metadata = { title: "Mon mot de passe : administration", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<AdminShell>{null}</AdminShell>}>
      <PasswordPage />
    </Suspense>
  );
}

async function PasswordPage() {
  await connection();
  const admin = await requireAdmin();
  return (
    <AdminShell name={admin.name}>
      <h1 className="type-display text-[clamp(2.75rem,6vw,4.5rem)]">Mon mot de passe</h1>
      <p className="mt-2 mb-8 max-w-xl text-gris">
        Connecté en tant que {admin.email}. Si tu utilises un mot de passe provisoire, remplace-le maintenant par un mot de passe que toi seul
        connais.
      </p>
      <AdminPasswordForm />
    </AdminShell>
  );
}
