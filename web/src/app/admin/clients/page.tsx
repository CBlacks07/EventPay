import type { Metadata } from "next";
import { Search } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminShell, fmtWhen } from "@/components/admin/shell";
import { group } from "@/lib/format";
import { updateCustomer } from "@/server/admin-actions";
import { requireAdmin } from "@/server/admin-auth";
import { listCustomers } from "@/server/admin-data";

export const metadata: Metadata = { title: "Clients : administration", robots: { index: false, follow: false } };

const field = "w-full rounded-full border border-ligne bg-nuit px-4 py-2 text-sm text-blanc outline-none focus:border-violet/70";

export default function Page({ searchParams }: PageProps<"/admin/clients">) {
  return (
    <Suspense fallback={<AdminShell>{null}</AdminShell>}>
      <Customers searchParams={searchParams} />
    </Suspense>
  );
}

async function Customers({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const admin = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const list = await listCustomers(q);

  return (
    <AdminShell active="/admin/clients" name={admin.name}>
      <h1 className="type-display text-[clamp(2.75rem,6vw,4.5rem)]">Clients</h1>
      <p className="mt-2 max-w-2xl text-gris">
        Les comptes sont créés au premier achat, avec le numéro de téléphone. Corriger un nom met aussi à jour ses tickets.
      </p>

      <form className="mt-6 flex max-w-xl gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Rechercher un client
        </label>
        <div className="flex flex-1 items-center gap-2 rounded-full border border-ligne bg-surface px-4 focus-within:border-violet/70">
          <Search className="size-4 text-gris" aria-hidden />
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Numéro, prénom, nom ou email"
            className="min-w-0 flex-1 bg-transparent py-3 text-base text-blanc outline-none placeholder:text-gris/70"
          />
        </div>
        <button type="submit" className="rounded-full bg-blanc px-5 font-semibold text-nuit">
          Chercher
        </button>
      </form>

      <ul className="mt-8 space-y-3">
        {list.map((u) => (
          <li key={u.id} className="rounded-[22px] border border-ligne bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-lg font-semibold">
                  {u.firstName} {u.lastName}
                </p>
                <p className="mt-1 text-sm text-gris">
                  +228 {u.phone}
                  {u.email ? `, ${u.email}` : ""}. Client depuis le {fmtWhen(u.createdAt)}.
                </p>
                <p className="mt-1 text-sm text-gris">
                  {u.orders} commande{u.orders > 1 ? "s" : ""} payée{u.orders > 1 ? "s" : ""}, {group(u.spent)} F au total.{" "}
                  <Link href={`/admin/commandes?q=${u.phone}`} className="text-blanc underline underline-offset-4">
                    Voir ses commandes
                  </Link>
                </p>
              </div>
              <details>
                <summary className="inline-flex cursor-pointer list-none rounded-full border border-ligne px-4 py-2 text-sm font-semibold hover:border-blanc/30 [&::-webkit-details-marker]:hidden">
                  Modifier
                </summary>
                <form action={updateCustomer.bind(null, u.id)} className="mt-3 grid min-w-72 gap-3">
                  <label className="text-xs text-gris">
                    Prénom
                    <input name="firstName" required defaultValue={u.firstName} className={`${field} mt-1`} />
                  </label>
                  <label className="text-xs text-gris">
                    Nom
                    <input name="lastName" defaultValue={u.lastName} className={`${field} mt-1`} />
                  </label>
                  <label className="text-xs text-gris">
                    Email
                    <input name="email" type="email" defaultValue={u.email} className={`${field} mt-1`} />
                  </label>
                  <p className="text-xs text-gris">Le numéro ne se modifie pas : c&apos;est l&apos;identifiant du compte.</p>
                  <button type="submit" className="rounded-full bg-blanc px-4 py-2 text-sm font-semibold text-nuit">
                    Enregistrer
                  </button>
                </form>
              </details>
            </div>
          </li>
        ))}
        {list.length === 0 && <li className="rounded-[22px] border border-dashed border-ligne p-8 text-center text-gris">Aucun client trouvé.</li>}
      </ul>
    </AdminShell>
  );
}
