import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminShell, fmtWhen } from "@/components/admin/shell";
import { StatCard } from "@/components/organizer/shell";
import { group, plural } from "@/lib/format";
import { requireAdmin } from "@/server/admin-auth";
import { auditTrail, platformOverview } from "@/server/admin-data";

export const metadata: Metadata = { title: "Administration", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<AdminShell>{null}</AdminShell>}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  await connection();
  const admin = await requireAdmin();
  const s = await platformOverview();
  const latest = await auditTrail(6);

  return (
    <AdminShell active="/admin" name={admin.name}>
      <h1 className="type-display text-[clamp(2.75rem,6vw,4.5rem)]">Vue d&apos;ensemble</h1>

      {s.organizersPending > 0 && (
        <Link
          href="/admin/organisateurs?statut=pending"
          className="mt-8 flex items-center justify-between gap-4 rounded-[22px] border border-[#ea580c]/40 bg-[#ea580c]/10 p-5 text-[#fdba74] hover:bg-[#ea580c]/15"
        >
          <span>
            {s.organizersPending} organisateur{s.organizersPending > 1 ? "s attendent" : " attend"} ta validation pour publier.
          </span>
          <span className="font-semibold">Voir</span>
        </Link>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Ventes payées" value={`${group(s.revenue)} F`} hint={plural(s.orders, "commande")} />
        <StatCard label="Commission de la plateforme" value={`${group(s.commission)} F`} hint="5 % des ventes payées" />
        <StatCard
          label="Tickets vendus"
          value={group(s.ticketsSold)}
          hint={`${plural(s.ticketsUsed, "scanné", "scannés")}, ${plural(s.ticketsCancelled, "annulé", "annulés")}`}
        />
        <StatCard label="Clients" value={group(s.customers)} />
        <StatCard label="Organisateurs" value={group(s.organizersTotal)} hint={`${s.organizersPending} en attente`} />
        <StatCard label="Événements" value={group(s.eventsTotal)} hint={`${s.eventsLive} en ligne`} />
      </div>

      <section className="mt-10 rounded-[22px] border border-ligne bg-surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Dernières actions de l&apos;équipe</h2>
          <Link href="/admin/journal" className="text-sm text-gris hover:text-blanc">
            Tout le journal
          </Link>
        </div>
        <ul className="mt-4 divide-y divide-ligne text-sm">
          {latest.map((l) => (
            <li key={l.id} className="flex flex-wrap justify-between gap-2 py-3">
              <span>
                <span className="font-medium">{l.action}</span> <span className="text-gris">: {l.target}</span>
              </span>
              <span className="text-gris">
                {l.admin?.name}, {fmtWhen(l.createdAt)}
              </span>
            </li>
          ))}
          {latest.length === 0 && <li className="py-3 text-gris">Rien pour l&apos;instant.</li>}
        </ul>
      </section>
    </AdminShell>
  );
}
