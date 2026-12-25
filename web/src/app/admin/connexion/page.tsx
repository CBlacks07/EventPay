import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminLoginForm } from "@/components/admin/client-bits";
import { AdminShell } from "@/components/admin/shell";
import { currentAdmin } from "@/server/admin-auth";

export const metadata: Metadata = { title: "Administration", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <AdminShell>
      <Suspense fallback={null}>
        <Gate />
      </Suspense>
    </AdminShell>
  );
}

async function Gate() {
  await connection();
  if (await currentAdmin()) redirect("/admin");
  return <AdminLoginForm />;
}
