import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminShell, Pill, ReasonAction } from "@/components/admin/shell";
import { longDate, plural, time } from "@/lib/format";
import { blockEvent, unblockEvent } from "@/server/admin-actions";
import { requireAdmin } from "@/server/admin-auth";
import { listAllEvents } from "@/server/admin-data";

export const metadata: Metadata = { title: "Événements : administration", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<AdminShell>{null}</AdminShell>}>
      <Events />
    </Suspense>
  );
}

async function Events() {
  await connection();
  const admin = await requireAdmin();
  const list = await listAllEvents();

  return (
    <AdminShell active="/admin/evenements" name={admin.name}>
      <h1 className="type-display text-[clamp(2.75rem,6vw,4.5rem)]">Événements</h1>
      <p className="mt-2 max-w-2xl text-gris">
        Bloquer un événement le retire de la vente tout de suite. L&apos;organisateur voit le motif et ne peut plus le remettre en ligne tant
        que tu ne l&apos;as pas débloqué. Les tickets déjà vendus restent valides : annule-les depuis « Commandes et tickets » si besoin.
      </p>

      <ul className="mt-8 space-y-3">
        {list.map((e) => (
          <li key={e.id} className="rounded-[22px] border border-ligne bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                  {e.status === "published" ? (
                    <Link href={`/evenement/${e.slug}`} target="_blank" className="hover:text-violet">
                      {e.title}
                    </Link>
                  ) : (
                    e.title
                  )}
                  {e.blockedReason ? (
                    <Pill tone="bad">Bloqué</Pill>
                  ) : e.status === "published" ? (
                    <Pill tone="ok">En ligne</Pill>
                  ) : (
                    <Pill tone="muted">Brouillon</Pill>
                  )}
                  {e.organizerStatus !== "approved" && <Pill tone="warn">Organisateur {e.organizerStatus === "pending" ? "en attente" : "suspendu"}</Pill>}
                </p>
                <p className="mt-1 text-sm text-gris">
                  {longDate(e.start)} à {time(e.start)}, {e.city}. Par {e.organizer}. {e.sold === 0 ? "Aucun ticket vendu" : plural(e.sold, "ticket vendu", "tickets vendus")}.
                </p>
                {e.blockedReason && <p className="mt-2 text-sm text-[#fda4af]">Motif : {e.blockedReason}</p>}
              </div>
              <div className="flex flex-wrap items-start gap-2">
                {e.blockedReason ? (
                  <form action={unblockEvent.bind(null, e.id)}>
                    <button type="submit" className="rounded-full border border-ligne px-4 py-2 text-sm font-semibold hover:border-blanc/30">
                      Débloquer
                    </button>
                  </form>
                ) : (
                  <ReasonAction label="Bloquer" action={blockEvent.bind(null, e.id)} placeholder="Motif (ex. informations trompeuses)" />
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </AdminShell>
  );
}
