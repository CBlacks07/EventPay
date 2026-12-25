import type { Metadata } from "next";
import { Search } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminShell, fmtWhen, Pill, ReasonAction } from "@/components/admin/shell";
import { group } from "@/lib/format";
import { cancelOrder, setTicketStatus } from "@/server/admin-actions";
import { requireAdmin } from "@/server/admin-auth";
import { recentOrders, searchOrders, searchPaperTicket } from "@/server/admin-data";
import { serialLabel } from "@/server/paper";

export const metadata: Metadata = { title: "Commandes : administration", robots: { index: false, follow: false } };

const ORDER = {
  paid: { label: "Payée", tone: "ok" },
  refunded: { label: "Remboursée", tone: "warn" },
  cancelled: { label: "Annulée", tone: "bad" },
  failed: { label: "Échouée", tone: "muted" },
  pending: { label: "En attente", tone: "muted" },
} as const;

const TICKET = {
  valid: { label: "Valide", tone: "ok" },
  used: { label: "Utilisé", tone: "muted" },
  cancelled: { label: "Annulé", tone: "bad" },
} as const;

export default function Page({ searchParams }: PageProps<"/admin/commandes">) {
  return (
    <Suspense fallback={<AdminShell>{null}</AdminShell>}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}

async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const admin = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 40) : "";
  const list = q ? await searchOrders(q) : await recentOrders();
  const paper = q && list.length === 0 ? await searchPaperTicket(q) : null;

  return (
    <AdminShell active="/admin/commandes" name={admin.name}>
      <h1 className="type-display text-[clamp(2.75rem,6vw,4.5rem)]">Commandes et tickets</h1>
      <p className="mt-2 max-w-2xl text-gris">
        Un client appelle ? Cherche sa commande avec son numéro de téléphone, le numéro de commande ou le code imprimé sous son QR code
        (tickets en ligne comme tickets papier).
      </p>

      <form className="mt-6 flex max-w-xl gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Rechercher
        </label>
        <div className="flex flex-1 items-center gap-2 rounded-full border border-ligne bg-surface px-4 focus-within:border-violet/70">
          <Search className="size-4 text-gris" aria-hidden />
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Téléphone ou code"
            className="min-w-0 flex-1 bg-transparent py-3 text-base text-blanc outline-none placeholder:text-gris/70"
          />
        </div>
        <button type="submit" className="rounded-full bg-blanc px-5 font-semibold text-nuit">
          Chercher
        </button>
      </form>

      <h2 className="mt-10 text-sm text-gris">{q ? `Résultats pour « ${q} »` : "Dernières commandes"}</h2>
      <ul className="mt-3 space-y-4">
        {list.map((o) => (
          <li key={o.id} className="rounded-[22px] border border-ligne bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                  Commande {o.ref} <Pill tone={ORDER[o.status].tone}>{ORDER[o.status].label}</Pill>
                </p>
                <p className="mt-1 text-sm text-gris">
                  {o.event}. {o.customer.name}, +228 {o.customer.phone}. {o.total === 0 ? "Gratuit" : `${group(o.total)} F`}
                  {o.method && o.method !== "free" ? ` par ${o.method === "flooz" ? "Flooz" : "Mixx by Yas"}` : ""}, le {fmtWhen(o.paidAt ?? o.createdAt)}
                </p>
              </div>
              {o.status === "paid" && (
                <div className="flex flex-wrap items-start gap-2">
                  {o.total > 0 && (
                    <ReasonAction
                      label="Marquer remboursée"
                      action={cancelOrder.bind(null, o.id, true)}
                      placeholder="Ex. remboursé par Flooz le 30/11"
                      tone="neutral"
                    />
                  )}
                  <ReasonAction label="Annuler la commande" action={cancelOrder.bind(null, o.id, false)} placeholder="Motif de l'annulation" />
                </div>
              )}
            </div>

            <ul className="mt-4 divide-y divide-ligne border-t border-ligne text-sm">
              {o.tickets.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{t.code}</span>
                    <span className="text-gris">
                      {t.tier}, {t.holder}
                    </span>
                    <Pill tone={TICKET[t.status].tone}>{TICKET[t.status].label}</Pill>
                    {t.usedAt && <span className="text-gris">scanné le {fmtWhen(t.usedAt)}</span>}
                  </span>
                  {o.status === "paid" && (
                    <span className="flex flex-wrap gap-2">
                      {t.status === "used" && (
                        <ReasonAction
                          label="Remettre valide"
                          action={setTicketStatus.bind(null, t.id, "valid")}
                          placeholder="Ex. scanné par erreur à l'entrée"
                          tone="neutral"
                        />
                      )}
                      {t.status === "cancelled" && (
                        <ReasonAction label="Réactiver" action={setTicketStatus.bind(null, t.id, "valid")} placeholder="Motif" tone="neutral" />
                      )}
                      {t.status !== "cancelled" && (
                        <ReasonAction label="Annuler ce ticket" action={setTicketStatus.bind(null, t.id, "cancelled")} placeholder="Motif" />
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
        {paper && (
          <li className="rounded-[22px] border border-ligne bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                  Ticket papier {serialLabel(paper.serial)} <Pill tone={TICKET[paper.status].tone}>{TICKET[paper.status].label}</Pill>
                  {paper.returned && <Pill tone="muted">Invendu rendu</Pill>}
                </p>
                <p className="mt-1 text-sm text-gris">
                  {paper.event}, {paper.tier}. Code {paper.code}. {paper.reseller ? `Confié à ${paper.reseller}.` : "Pas encore confié à un revendeur."}
                  {paper.usedAt ? ` Scanné le ${fmtWhen(paper.usedAt)}.` : ""}
                </p>
              </div>
              {!paper.batchCancelled && (
                <span className="flex flex-wrap gap-2">
                  {paper.status === "used" && (
                    <ReasonAction label="Remettre valide" action={setTicketStatus.bind(null, paper.id, "valid")} placeholder="Ex. scanné par erreur" tone="neutral" />
                  )}
                  {paper.status === "cancelled" && (
                    <ReasonAction label="Réactiver" action={setTicketStatus.bind(null, paper.id, "valid")} placeholder="Motif" tone="neutral" />
                  )}
                  {paper.status !== "cancelled" && (
                    <ReasonAction label="Annuler ce ticket" action={setTicketStatus.bind(null, paper.id, "cancelled")} placeholder="Motif" />
                  )}
                </span>
              )}
            </div>
          </li>
        )}
        {list.length === 0 && !paper && (
          <li className="rounded-[22px] border border-dashed border-ligne p-8 text-center text-gris">
            {q ? "Aucune commande trouvée. Vérifie le numéro ou le code." : "Pas encore de commande."}
          </li>
        )}
      </ul>
    </AdminShell>
  );
}
