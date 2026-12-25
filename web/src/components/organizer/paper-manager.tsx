"use client";

import { Download, LoaderCircle, Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { group, plural } from "@/lib/format";
import { addReseller, assignRange, cancelBatch, createBatch, recordPayment, returnUnsold } from "@/server/paper-actions";

type Tier = { name: string; price: number; capacity: number | null; left: number | null };
type Batch = { id: string; tierName: string; unitPrice: number; quantity: number; from: number; to: number; cancelled: boolean; unassigned: number; entered: number };
type Account = {
  id: string;
  name: string;
  phone: string | null;
  place: string | null;
  received: number;
  returned: number;
  owed: number;
  entered: number;
  due: number;
  paid: number;
  remaining: number;
  ranges: string[];
};

const field =
  "mt-1.5 w-full rounded-xl border border-ligne bg-nuit px-3 py-2.5 text-base text-blanc outline-none placeholder:text-gris/70 focus:border-violet/70";
const pad = (n: number) => String(n).padStart(4, "0");
const num = (s: string) => Number(s.replace(/\D/g, "") || 0);

type Feedback = { kind: "ok" | "error"; text: string } | null;

/** Petit formulaire qui appelle une action serveur et affiche le résultat */
function ActionForm({
  children,
  submit,
  label,
  run,
}: {
  children: ReactNode;
  submit: string;
  label?: string;
  run: () => Promise<{ ok: true; message: string } | { ok: false; error: string }>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setFeedback(null);
        try {
          const res = await run();
          setFeedback(res.ok ? { kind: "ok", text: res.message } : { kind: "error", text: res.error });
          if (res.ok) router.refresh();
        } catch {
          setFeedback({ kind: "error", text: "Pas de connexion. Réessaie." });
        }
        setBusy(false);
      }}
      aria-label={label}
    >
      <div className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] sm:items-end">
        {children}
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-fort px-4 py-2.5 font-semibold text-white hover:bg-violet disabled:opacity-70"
        >
          {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
          {submit}
        </button>
      </div>
      {feedback && (
        <p role={feedback.kind === "error" ? "alert" : "status"} className={`mt-2 text-sm ${feedback.kind === "ok" ? "text-cyan" : "text-[#fda4af]"}`}>
          {feedback.text}
        </p>
      )}
    </form>
  );
}

export function PaperManager({ eventId, tiers, batches, accounts }: { eventId: string; tiers: Tier[]; batches: Batch[]; accounts: Account[] }) {
  const router = useRouter();
  const [batchForm, setBatchForm] = useState({ tierName: tiers[0]?.name ?? "", quantity: "100" });
  const [resellerForm, setResellerForm] = useState({ name: "", phone: "", place: "" });
  const [assign, setAssign] = useState({ resellerId: "", from: "", to: "" });
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  // Par défaut : le premier revendeur de la liste (y compris s'il vient d'être ajouté)
  const resellerId = accounts.some((a) => a.id === assign.resellerId) ? assign.resellerId : (accounts[0]?.id ?? "");

  return (
    <div className="space-y-12">
      {/* 1. Lots */}
      <section>
        <h2 className="text-xl font-semibold">1. Créer les tickets à imprimer</h2>
        <p className="mt-1 max-w-2xl text-sm text-gris">
          Le site crée un QR code unique pour chaque ticket. Envoie ensuite le fichier ou la planche à ton imprimeur : il imprime le QR code et
          le numéro sur chaque ticket, avec ton design.
        </p>
        <div className="mt-4 rounded-[22px] border border-ligne bg-surface p-5">
          <ActionForm
            submit="Créer le lot"
            label="Créer un lot"
            run={async () => {
              const r = await createBatch(eventId, { tierName: batchForm.tierName, quantity: num(batchForm.quantity) });
              return r.ok ? { ok: true, message: `${plural(r.count, "ticket créé", "tickets créés")}. Télécharge le fichier pour l'imprimeur ci-dessous.` } : r;
            }}
          >
            <label className="block text-sm font-medium">
              Tarif
              <select className={field} value={batchForm.tierName} onChange={(e) => setBatchForm({ ...batchForm, tierName: e.target.value })}>
                {tiers.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} ({t.price === 0 ? "gratuit" : `${group(t.price)} F`}
                    {t.left !== null ? `, ${t.left} places restantes` : ""})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium">
              Nombre de tickets
              <input
                className={field}
                inputMode="numeric"
                value={batchForm.quantity}
                onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value.replace(/\D/g, "") })}
              />
            </label>
          </ActionForm>
        </div>

        {batches.length > 0 && (
          <ul className="mt-4 space-y-3">
            {batches.map((b) => (
              <li key={b.id} className={`rounded-[22px] border border-ligne bg-surface p-5 ${b.cancelled ? "opacity-60" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold">
                      {b.tierName} : {plural(b.quantity, "ticket")}, du N° {pad(b.from)} au N° {pad(b.to)}
                      {b.cancelled && <span className="ml-2 text-sm font-medium text-[#fda4af]">Lot annulé</span>}
                    </p>
                    <p className="mt-1 text-sm text-gris">
                      {b.unitPrice === 0 ? "Gratuit" : `${group(b.unitPrice)} F l'unité`}. {plural(b.unassigned, "pas encore confié", "pas encore confiés")} à un
                      revendeur, {plural(b.entered, "déjà entré", "déjà entrés")}.
                    </p>
                  </div>
                  {!b.cancelled && (
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`/organisateur/evenements/${eventId}/papier/${b.id}/imprimer`}
                        target="_blank"
                        className="inline-flex items-center gap-2 rounded-full border border-ligne px-4 py-2 text-sm font-semibold hover:border-blanc/30"
                      >
                        <Printer className="size-4" aria-hidden />
                        Planche à imprimer
                      </a>
                      <a
                        href={`/organisateur/evenements/${eventId}/papier/${b.id}/csv`}
                        className="inline-flex items-center gap-2 rounded-full border border-ligne px-4 py-2 text-sm font-semibold hover:border-blanc/30"
                      >
                        <Download className="size-4" aria-hidden />
                        Fichier pour l&apos;imprimeur
                      </a>
                      {confirmCancel === b.id ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await cancelBatch(eventId, b.id);
                            setConfirmCancel(null);
                            router.refresh();
                          }}
                          className="rounded-full bg-[#dc2626] px-4 py-2 text-sm font-semibold text-white"
                        >
                          Oui, annuler ces tickets
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancel(b.id)}
                          className="rounded-full border border-[#fb7185]/40 px-4 py-2 text-sm font-semibold text-[#fda4af] hover:bg-[#fb7185]/10"
                        >
                          Annuler le lot
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {confirmCancel === b.id && (
                  <p className="mt-3 text-sm text-[#fda4af]">
                    Lot perdu, volé ou mal imprimé ? Ses tickets non encore utilisés seront refusés à l&apos;entrée. Les places reviennent en vente.
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. Revendeurs */}
      <section>
        <h2 className="text-xl font-semibold">2. Confier les tickets aux revendeurs</h2>
        <p className="mt-1 max-w-2xl text-sm text-gris">
          Points de vente, kiosques, revendeurs : note qui reçoit quels numéros. Un ticket ne peut être confié qu&apos;à un seul revendeur.
        </p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-[22px] border border-ligne bg-surface p-5">
            <p className="mb-3 font-semibold">Ajouter un revendeur</p>
            <ActionForm
              submit="Ajouter"
              label="Ajouter un revendeur"
              run={async () => {
                const r = await addReseller(eventId, resellerForm);
                if (r.ok) setResellerForm({ name: "", phone: "", place: "" });
                return r.ok ? { ok: true, message: `${resellerForm.name} ajouté.` } : r;
              }}
            >
              <label className="block text-sm font-medium">
                Nom
                <input className={field} value={resellerForm.name} onChange={(e) => setResellerForm({ ...resellerForm, name: e.target.value })} placeholder="Kiosque Bè" />
              </label>
              <label className="block text-sm font-medium">
                Téléphone
                <input
                  className={field}
                  inputMode="numeric"
                  value={resellerForm.phone}
                  onChange={(e) => setResellerForm({ ...resellerForm, phone: e.target.value.replace(/\D/g, "").slice(0, 8) })}
                  placeholder="90123456"
                />
              </label>
              <label className="block text-sm font-medium">
                Lieu
                <input className={field} value={resellerForm.place} onChange={(e) => setResellerForm({ ...resellerForm, place: e.target.value })} placeholder="Marché de Bè" />
              </label>
            </ActionForm>
          </div>

          <div className="rounded-[22px] border border-ligne bg-surface p-5">
            <p className="mb-3 font-semibold">Remettre des tickets</p>
            {accounts.length === 0 ? (
              <p className="text-sm text-gris">Ajoute d&apos;abord un revendeur.</p>
            ) : (
              <ActionForm
                submit="Remettre"
                label="Remettre des tickets"
                run={async () => {
                  const r = await assignRange(eventId, { resellerId, from: num(assign.from), to: num(assign.to) });
                  const who = accounts.find((a) => a.id === resellerId)?.name;
                  return r.ok ? { ok: true, message: `${plural(r.count, "ticket remis", "tickets remis")} à ${who}.` } : r;
                }}
              >
                <label className="block text-sm font-medium">
                  Revendeur
                  <select className={field} value={resellerId} onChange={(e) => setAssign({ ...assign, resellerId: e.target.value })}>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Du N°
                  <input className={field} inputMode="numeric" value={assign.from} onChange={(e) => setAssign({ ...assign, from: e.target.value.replace(/\D/g, "") })} placeholder="1" />
                </label>
                <label className="block text-sm font-medium">
                  Au N°
                  <input className={field} inputMode="numeric" value={assign.to} onChange={(e) => setAssign({ ...assign, to: e.target.value.replace(/\D/g, "") })} placeholder="100" />
                </label>
              </ActionForm>
            )}
          </div>
        </div>
      </section>

      {/* 3. Comptes */}
      <section>
        <h2 className="text-xl font-semibold">3. Faire les comptes</h2>
        <p className="mt-1 max-w-2xl text-sm text-gris">
          En dépôt-vente, le revendeur doit tous les tickets qu&apos;il a reçus, sauf ceux qu&apos;il rend. Les entrées scannées te permettent de vérifier
          ce qu&apos;il déclare.
        </p>
        {accounts.length === 0 ? (
          <p className="mt-4 rounded-[22px] border border-dashed border-ligne p-6 text-center text-gris">Aucun revendeur pour l&apos;instant.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {accounts.map((a) => (
              <ResellerAccount key={a.id} eventId={eventId} account={a} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ResellerAccount({ eventId, account: a }: { eventId: string; account: Account }) {
  const [ret, setRet] = useState({ from: "", to: "" });
  const [pay, setPay] = useState({ amount: "", note: "" });
  const settled = a.received > 0 && a.remaining <= 0;

  return (
    <li className="rounded-[22px] border border-ligne bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-lg font-semibold">{a.name}</p>
          <p className="text-sm text-gris">{[a.place, a.phone ? `+228 ${a.phone}` : null].filter(Boolean).join(", ") || "Pas de coordonnées"}</p>
          {a.ranges.length > 0 && <p className="mt-1 text-sm text-gris">Numéros reçus : {a.ranges.join(", ")}</p>}
        </div>
        <div className="text-right">
          <p className="text-sm text-gris">Reste à verser</p>
          <p className={`type-display text-4xl ${settled ? "text-cyan" : ""}`}>{settled ? "Soldé" : `${group(Math.max(0, a.remaining))} F`}</p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
        {[
          ["Reçus", group(a.received)],
          ["Rendus invendus", group(a.returned)],
          ["Entrés (scannés)", group(a.entered)],
          ["À payer", `${group(a.due)} F`],
          ["Déjà versé", `${group(a.paid)} F`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-nuit p-3">
            <dt className="text-gris">{k}</dt>
            <dd className="mt-1 font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      {a.received > 0 && (
        <div className="mt-5 grid gap-4 border-t border-ligne pt-5 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-semibold">Reprendre des invendus</p>
            <ActionForm
              submit="Reprendre"
              run={async () => {
                const r = await returnUnsold(eventId, { resellerId: a.id, from: num(ret.from), to: num(ret.to) });
                if (r.ok) setRet({ from: "", to: "" });
                return r.ok ? { ok: true, message: `${plural(r.count, "invendu repris", "invendus repris")} : ils ne passeront plus à l'entrée.` } : r;
              }}
            >
              <label className="block text-sm">
                Du N°
                <input className={field} inputMode="numeric" value={ret.from} onChange={(e) => setRet({ ...ret, from: e.target.value.replace(/\D/g, "") })} />
              </label>
              <label className="block text-sm">
                Au N°
                <input className={field} inputMode="numeric" value={ret.to} onChange={(e) => setRet({ ...ret, to: e.target.value.replace(/\D/g, "") })} />
              </label>
            </ActionForm>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Noter un versement</p>
            <ActionForm
              submit="Noter"
              run={async () => {
                const r = await recordPayment(eventId, { resellerId: a.id, amount: num(pay.amount), note: pay.note });
                if (r.ok) setPay({ amount: "", note: "" });
                return r.ok ? { ok: true, message: `Versement de ${group(num(pay.amount))} F noté.` } : r;
              }}
            >
              <label className="block text-sm">
                Montant (FCFA)
                <input className={field} inputMode="numeric" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value.replace(/\D/g, "") })} />
              </label>
              <label className="block text-sm">
                Note
                <input className={field} value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} placeholder="Flooz, espèces…" maxLength={120} />
              </label>
            </ActionForm>
          </div>
        </div>
      )}
    </li>
  );
}
