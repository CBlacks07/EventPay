import type { Metadata } from "next";
import { Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { OrganizerShell, StatCard, StatusBadge } from "@/components/organizer/shell";
import { group, longDate, time } from "@/lib/format";
import { site } from "@/lib/site";
import { currentOrganizer } from "@/server/organizer-auth";
import { organizerEvents } from "@/server/organizer-data";

export const metadata: Metadata = { title: `Mes événements : ${site.name}`, robots: { index: false } };

export default function Page() {
  return (
    <Suspense fallback={<OrganizerShell>{null}</OrganizerShell>}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  await connection();
  const org = await currentOrganizer();
  if (!org) redirect("/organisateur/connexion");
  const list = await organizerEvents(org.id);
  const sold = list.reduce((a, e) => a + e.sold, 0);
  const revenue = list.reduce((a, e) => a + e.revenue, 0);
  const live = list.filter((e) => e.status === "published").length;

  return (
    <OrganizerShell name={org.name}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-gris">Bonjour {org.name}</p>
          <h1 className="type-display mt-1 text-[clamp(3rem,7vw,5rem)]">Mes événements</h1>
        </div>
        <Link
          href="/organisateur/evenements/nouveau"
          className="inline-flex items-center gap-2 rounded-full bg-violet-fort px-6 py-3.5 font-semibold text-white hover:bg-violet"
        >
          <Plus className="size-5" aria-hidden />
          Créer un événement
        </Link>
      </div>

      {org.status === "pending" && (
        <p className="mt-8 rounded-[22px] border border-cyan/30 bg-cyan/10 p-5 text-cyan">
          Ton compte est en cours de validation par l&apos;équipe (en général sous 24 h). Tu peux déjà préparer tes
          événements : tu pourras les mettre en ligne dès que ton compte sera validé.
        </p>
      )}

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        <StatCard label="Événements en ligne" value={String(live)} hint={`${list.length - live} en brouillon`} />
        <StatCard label="Tickets vendus" value={group(sold)} />
        <StatCard label="Recettes" value={`${group(revenue)} F`} hint="Ventes payées, avant commission" />
      </div>

      {list.length === 0 ? (
        <div className="mt-10 rounded-[28px] border border-dashed border-ligne p-10 text-center">
          <p className="text-xl font-semibold">Ton premier événement t&apos;attend</p>
          <p className="mx-auto mt-2 max-w-md text-gris">
            Donne-lui un nom, une date et des tarifs : tu pourras le relire avant de le mettre en ligne.
          </p>
        </div>
      ) : (
        <ul className="mt-10 space-y-3">
          {list.map((e) => {
            const pct = e.capacity ? Math.min(100, Math.round((e.sold / e.capacity) * 100)) : null;
            return (
              <li key={e.id}>
                <Link
                  href={`/organisateur/evenements/${e.id}`}
                  className="flex flex-col gap-4 rounded-[22px] border border-ligne bg-surface p-4 transition-colors hover:border-violet/50 sm:flex-row sm:items-center"
                >
                  <span className="relative h-20 w-full shrink-0 overflow-hidden rounded-2xl sm:w-28">
                    <Image src={e.image} alt="" fill sizes="112px" className="object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-semibold">{e.title}</span>
                      <StatusBadge status={e.status} />
                    </span>
                    <span className="mt-1 block text-sm text-gris">
                      {longDate(e.start)} à {time(e.start)}, {e.venue}, {e.city}
                    </span>
                    {pct !== null && (
                      <span className="mt-3 block h-1.5 max-w-sm overflow-hidden rounded-full bg-nuit">
                        <span className="block h-full rounded-full bg-violet" style={{ width: `${pct}%` }} />
                      </span>
                    )}
                  </span>
                  <span className="grid shrink-0 grid-cols-3 gap-6 text-sm sm:text-right">
                    <span>
                      <span className="block text-gris">Vendus</span>
                      <span className="font-semibold">
                        {group(e.sold)}
                        {e.capacity ? ` / ${group(e.capacity)}` : ""}
                      </span>
                    </span>
                    <span>
                      <span className="block text-gris">Entrées</span>
                      <span className="font-semibold">{group(e.entered)}</span>
                    </span>
                    <span>
                      <span className="block text-gris">Recettes</span>
                      <span className="font-semibold whitespace-nowrap">{group(e.revenue)} F</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </OrganizerShell>
  );
}
