import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ResetPasswordButton } from "@/components/admin/client-bits";
import { AdminShell, fmtWhen, Pill, ReasonAction } from "@/components/admin/shell";
import { setOrganizerStatus } from "@/server/admin-actions";
import { requireAdmin } from "@/server/admin-auth";
import { listOrganizers } from "@/server/admin-data";
import { plural } from "@/lib/format";

export const metadata: Metadata = { title: "Organisateurs : administration", robots: { index: false, follow: false } };

const STATUS = {
  pending: { label: "En attente", tone: "warn" },
  approved: { label: "Validé", tone: "ok" },
  suspended: { label: "Suspendu", tone: "bad" },
} as const;

export default function Page({ searchParams }: PageProps<"/admin/organisateurs">) {
  return (
    <Suspense fallback={<AdminShell>{null}</AdminShell>}>
      <Organizers searchParams={searchParams} />
    </Suspense>
  );
}

async function Organizers({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const admin = await requireAdmin();
  const sp = await searchParams;
  const filter = typeof sp.statut === "string" && sp.statut in STATUS ? (sp.statut as keyof typeof STATUS) : undefined;
  const list = await listOrganizers(filter);

  return (
    <AdminShell active="/admin/organisateurs" name={admin.name}>
      <h1 className="type-display text-[clamp(2.75rem,6vw,4.5rem)]">Organisateurs</h1>
      <p className="mt-2 max-w-2xl text-gris">
        Un nouvel organisateur peut préparer ses événements, mais ne peut les mettre en ligne qu&apos;une fois validé. Suspendre un compte
        retire tous ses événements de la vente et le déconnecte.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {[undefined, "pending", "approved", "suspended"].map((s) => (
          <Link
            key={s ?? "tous"}
            href={s ? `/admin/organisateurs?statut=${s}` : "/admin/organisateurs"}
            className={`rounded-full px-4 py-2 text-sm font-medium ${filter === s ? "bg-blanc text-nuit" : "border border-ligne text-blanc/75 hover:text-blanc"}`}
          >
            {s ? STATUS[s as keyof typeof STATUS].label : "Tous"}
          </Link>
        ))}
      </div>

      <ul className="mt-8 space-y-3">
        {list.map((o) => (
          <li key={o.id} className="rounded-[22px] border border-ligne bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                  {o.name} <Pill tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Pill>
                </p>
                <p className="mt-1 text-sm text-gris">
                  {o.email}
                  {o.phone ? `, +228 ${o.phone}` : ""}, inscrit le {fmtWhen(o.createdAt)}
                </p>
                <p className="mt-1 text-sm text-gris">
                  {o.events === 0 ? "Aucun événement pour l'instant" : `${plural(o.events, "événement")}, dont ${o.live} en ligne`}
                </p>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                {o.status !== "approved" && (
                  <form action={setOrganizerStatus.bind(null, o.id, "approved")}>
                    <button type="submit" className="rounded-full bg-cyan px-4 py-2 text-sm font-semibold text-nuit">
                      {o.status === "suspended" ? "Réactiver" : "Valider"}
                    </button>
                  </form>
                )}
                {o.status !== "suspended" && (
                  <ReasonAction
                    label="Suspendre"
                    action={setOrganizerStatus.bind(null, o.id, "suspended")}
                    placeholder="Motif (ex. faux événement signalé)"
                  />
                )}
                <ResetPasswordButton organizerId={o.id} />
              </div>
            </div>
          </li>
        ))}
        {list.length === 0 && <li className="rounded-[22px] border border-dashed border-ligne p-8 text-center text-gris">Aucun organisateur ici.</li>}
      </ul>
    </AdminShell>
  );
}
