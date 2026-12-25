import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminShell, fmtWhen } from "@/components/admin/shell";
import { requireAdmin } from "@/server/admin-auth";
import { auditTrail } from "@/server/admin-data";

export const metadata: Metadata = { title: "Journal : administration", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<AdminShell>{null}</AdminShell>}>
      <Journal />
    </Suspense>
  );
}

async function Journal() {
  await connection();
  const admin = await requireAdmin();
  const logs = await auditTrail(200);

  return (
    <AdminShell active="/admin/journal" name={admin.name}>
      <h1 className="type-display text-[clamp(2.75rem,6vw,4.5rem)]">Journal</h1>
      <p className="mt-2 max-w-2xl text-gris">
        Chaque action de l&apos;équipe est notée ici, avec son motif. Rien ne peut être effacé depuis le site.
      </p>
      <div className="mt-8 overflow-x-auto rounded-[22px] border border-ligne bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-gris">
            <tr className="border-b border-ligne">
              <th className="px-5 py-3 font-normal">Quand</th>
              <th className="px-5 py-3 font-normal">Qui</th>
              <th className="px-5 py-3 font-normal">Action</th>
              <th className="px-5 py-3 font-normal">Sur</th>
              <th className="px-5 py-3 font-normal">Motif ou détail</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-b border-ligne last:border-0 align-top">
                <td className="px-5 py-3 whitespace-nowrap text-gris">{fmtWhen(l.createdAt)}</td>
                <td className="px-5 py-3">{l.admin?.name ?? "Système"}</td>
                <td className="px-5 py-3 font-medium">{l.action}</td>
                <td className="px-5 py-3">{l.target}</td>
                <td className="px-5 py-3 text-gris">{l.details}</td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-gris">
                  Rien pour l&apos;instant.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
