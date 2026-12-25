"use client";

import { ArrowLeft, Check, CreditCard, LoaderCircle, Smartphone } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Tier } from "@/data/event-details";
import type { EventItem } from "@/data/events";
import { group, longDate, price, time } from "@/lib/format";
import { confirmDemoPayment, placeOrder } from "@/server/actions";
import type { IssuedTicket } from "@/server/orders";
import { EASE, getLenis } from "../providers";
import { TicketCard } from "../ticket-card";

type Step = 0 | 1 | 2;
type Method = "flooz" | "mixx";
type Buyer = { firstName: string; lastName: string; phone: string; email: string };
type PendingOrder = { orderId: string; accessToken: string; ref: string };

const STEPS = ["Tes coordonnées", "Paiement", "Ton ticket"];
const NETWORK_ERROR = "Ça n'a pas marché de notre côté. Vérifie ta connexion et réessaie.";

/** « 90123456 » → « 90 12 34 56 » */
const formatPhone = (digits: string) => digits.replace(/(\d{2})(?=\d)/g, "$1 ");
const onlyDigits = (s: string) => s.replace(/\D/g, "").slice(0, 8);

export function EmptyCart() {
  return (
    <div className="mx-auto max-w-lg py-20 text-center">
      <h1 className="type-display text-5xl">Ton panier est vide</h1>
      <p className="mt-4 text-lg text-gris">Choisis d&apos;abord un événement et tes places, puis reviens ici pour payer.</p>
      <Link href="/#a-l-affiche" className="mt-8 inline-flex rounded-full bg-blanc px-6 py-3.5 font-semibold text-nuit">
        Voir les événements
      </Link>
    </div>
  );
}

export function Checkout({ ev, tiers, q }: { ev: EventItem; tiers: Tier[]; q: number[] }) {
  const details = { tiers };
  const lines = tiers
    .map((t, i) => ({ tier: t, qty: t.status === "soldout" ? 0 : (q[i] ?? 0) }))
    .filter((l) => l.qty > 0);

  const count = lines.reduce((a, l) => a + l.qty, 0);
  const total = lines.reduce((a, l) => a + l.qty * l.tier.price, 0);
  const free = total === 0;

  const [step, setStep] = useState<Step>(0);
  const [buyer, setBuyer] = useState<Buyer>({ firstName: "", lastName: "", phone: "", email: "" });
  const [order, setOrder] = useState<PendingOrder | null>(null);
  const [tickets, setTickets] = useState<IssuedTicket[]>([]);

  // Remonter en haut à chaque étape
  useEffect(() => {
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(0, { immediate: true });
    else window.scrollTo({ top: 0 });
  }, [step]);

  if (count === 0) return <EmptyCart />;

  // Étape 1 → le serveur enregistre le compte et la commande (et recalcule les prix)
  const submitBuyer = async (): Promise<string | null> => {
    try {
      const res = await placeOrder({
        slug: ev.slug,
        quantities: details.tiers.map((_, i) => q[i] ?? 0),
        ...buyer,
      });
      if (!res.ok) return res.error;
      setOrder({ orderId: res.orderId, accessToken: res.accessToken, ref: res.ref });
      if (res.tickets) {
        setTickets(res.tickets);
        setStep(2);
      } else {
        setStep(1);
      }
      return null;
    } catch {
      return NETWORK_ERROR;
    }
  };

  const finish = (issued: IssuedTicket[]) => {
    setTickets(issued);
    setStep(2);
  };

  return (
    <div>
      {step < 2 && (
        <Link
          href={`/evenement/${ev.slug}`}
          className="mb-8 inline-flex items-center gap-2 text-sm text-gris transition-colors hover:text-blanc"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Revenir à l&apos;événement
        </Link>
      )}

      <Stepper step={step} skipPayment={free} />

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-16">
        <div className="min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -28 }}
              transition={{ duration: 0.4, ease: EASE }}
            >
              {step === 0 && (
                <BuyerStep buyer={buyer} setBuyer={setBuyer} free={free} onSubmit={submitBuyer} />
              )}
              {step === 1 && order && (
                <PaymentStep order={order} total={total} phone={buyer.phone} onBack={() => setStep(0)} onPaid={finish} />
              )}
              {step === 2 && order && (
                <TicketsStep
                  refCode={order.ref}
                  firstName={buyer.firstName}
                  tickets={tickets}
                  title={ev.title}
                  start={ev.start}
                  place={`${ev.venue}, ${ev.city}`}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Récapitulatif */}
        <aside className="order-first lg:order-none lg:sticky lg:top-8 lg:self-start">
          <div className="overflow-hidden rounded-[28px] border border-ligne bg-surface">
            <div className="relative h-32 sm:h-40">
              <Image src={ev.image} alt="" fill sizes="368px" className="object-cover" />
              <div className="absolute inset-0 bg-linear-to-t from-surface to-transparent" />
            </div>
            <div className="p-6 pt-2">
              <p className="text-lg font-semibold">{ev.title}</p>
              <p className="mt-1 text-sm text-gris">
                {longDate(ev.start)} à {time(ev.start)}
                <br />
                {ev.venue}, {ev.city}
              </p>
              <ul className="mt-5 space-y-2 border-t border-ligne pt-5 text-sm">
                {lines.map((l) => (
                  <li key={l.tier.name} className="flex justify-between gap-4">
                    <span>
                      {l.qty} × {l.tier.name}
                    </span>
                    <span className="whitespace-nowrap">{l.tier.price === 0 ? "Gratuit" : price(l.qty * l.tier.price)}</span>
                  </li>
                ))}
                <li className="flex justify-between gap-4 text-gris">
                  <span>Frais de service</span>
                  <span>Offerts</span>
                </li>
              </ul>
              <div className="mt-5 flex items-baseline justify-between border-t border-ligne pt-5">
                <span className="text-gris">Total</span>
                <span className="type-display text-3xl">{free ? "Gratuit" : `${group(total)} FCFA`}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Stepper({ step, skipPayment }: { step: Step; skipPayment: boolean }) {
  const steps = skipPayment ? [STEPS[0], STEPS[2]] : STEPS;
  const current = skipPayment ? (step === 2 ? 1 : 0) : step;
  return (
    <ol className="grid gap-3" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((label, i) => (
        <li key={label} aria-current={i === current ? "step" : undefined}>
          <div className="h-1 overflow-hidden rounded-full bg-surface-haute">
            <motion.div
              className="h-full origin-left rounded-full bg-violet"
              initial={false}
              animate={{ scaleX: i <= current ? 1 : 0 }}
              transition={{ duration: 0.6, ease: EASE }}
            />
          </div>
          <p className={`mt-2 text-sm ${i <= current ? "text-blanc" : "text-gris"}`}>
            <span className="tabular-nums">{i + 1}.</span> {label}
          </p>
        </li>
      ))}
    </ol>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <div className="mt-2">{children}</div>
      {error ? (
        <p id={`${id}-msg`} className="mt-2 text-sm text-[#fb7185]">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-msg`} className="mt-2 text-sm text-gris">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-2xl border border-ligne bg-surface px-4 py-3.5 text-base text-blanc outline-none transition-[border-color,box-shadow] placeholder:text-gris/70 focus:border-violet/70 focus:shadow-[0_0_0_4px_rgb(139_92_246/0.18)] aria-[invalid=true]:border-[#fb7185]/70";

function BuyerStep({
  buyer,
  setBuyer,
  free,
  onSubmit,
}: {
  buyer: Buyer;
  setBuyer: (b: Buyer) => void;
  free: boolean;
  onSubmit: () => Promise<string | null>;
}) {
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const errors = {
    firstName: buyer.firstName.trim() ? "" : "Indique ton prénom, il sera écrit sur le ticket.",
    phone:
      buyer.phone.length === 8
        ? ""
        : "Le numéro doit avoir 8 chiffres, par exemple 90 12 34 56.",
    email: !buyer.email || /^\S+@\S+\.\S+$/.test(buyer.email) ? "" : "Cette adresse email n'a pas l'air complète.",
  };
  const valid = !errors.firstName && !errors.phone && !errors.email;
  const show = (k: keyof typeof errors) => (tried ? errors[k] : "");

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setTried(true);
        if (!valid || sending) return;
        setSending(true);
        setServerError(null);
        const error = await onSubmit();
        setSending(false);
        setServerError(error);
      }}
    >
      <h1 className="type-display text-[clamp(2.5rem,6vw,4rem)]">Qui vient ?</h1>
      <p className="mt-3 max-w-lg text-lg text-gris">
        Ton compte se crée avec ton numéro, pas besoin de mot de passe. C&apos;est aussi là que tu retrouveras tes tickets.
      </p>

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Field id="firstName" label="Prénom" error={show("firstName")}>
          <input
            id="firstName"
            autoComplete="given-name"
            value={buyer.firstName}
            onChange={(e) => setBuyer({ ...buyer, firstName: e.target.value })}
            aria-invalid={!!show("firstName")}
            aria-describedby="firstName-msg"
            className={inputClass}
            placeholder="Afi"
          />
        </Field>
        <Field id="lastName" label="Nom" hint="Facultatif">
          <input
            id="lastName"
            autoComplete="family-name"
            value={buyer.lastName}
            onChange={(e) => setBuyer({ ...buyer, lastName: e.target.value })}
            aria-describedby="lastName-msg"
            className={inputClass}
            placeholder="Koffi"
          />
        </Field>
        <div className="sm:col-span-2">
          <Field id="phone" label="Numéro de téléphone" error={show("phone")} hint="Celui de ton compte Flooz ou Mixx by Yas">
            <div className="flex gap-2">
              <span className="grid shrink-0 place-items-center rounded-2xl border border-ligne bg-surface px-4 text-base text-gris">
                +228
              </span>
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={formatPhone(buyer.phone)}
                onChange={(e) => setBuyer({ ...buyer, phone: onlyDigits(e.target.value) })}
                aria-invalid={!!show("phone")}
                aria-describedby="phone-msg"
                className={`${inputClass} tabular-nums`}
                placeholder="90 12 34 56"
              />
            </div>
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field id="email" label="Email" error={show("email")} hint="Facultatif : pour recevoir aussi ton ticket par email">
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={buyer.email}
              onChange={(e) => setBuyer({ ...buyer, email: e.target.value.trim() })}
              aria-invalid={!!show("email")}
              aria-describedby="email-msg"
              className={inputClass}
              placeholder="afi@exemple.com"
            />
          </Field>
        </div>
      </div>

      {serverError && (
        <p role="alert" className="mt-6 rounded-2xl border border-[#fb7185]/40 bg-[#fb7185]/10 p-4 text-sm text-[#fda4af]">
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={sending}
        className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full bg-violet-fort py-4 font-semibold text-white transition-colors duration-300 hover:bg-violet disabled:opacity-70 sm:w-auto sm:px-10"
      >
        {sending && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
        {sending ? "Un instant…" : free ? "Confirmer ma réservation" : "Continuer vers le paiement"}
      </button>
    </form>
  );
}

function PaymentStep({
  order,
  total,
  phone,
  onBack,
  onPaid,
}: {
  order: PendingOrder;
  total: number;
  phone: string;
  onBack: () => void;
  onPaid: (tickets: IssuedTicket[]) => void;
}) {
  const [method, setMethod] = useState<Method>("flooz");
  const [status, setStatus] = useState<"idle" | "pending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedTicket[] | null>(null);
  const label = method === "flooz" ? "Flooz" : "Mixx by Yas";

  // Une fois « Paiement reçu » affiché un instant, on passe aux tickets
  useEffect(() => {
    if (status !== "done" || !issued) return;
    const t = window.setTimeout(() => onPaid(issued), 1200);
    return () => window.clearTimeout(t);
  }, [status, issued, onPaid]);

  // Démo : on laisse « le temps de valider sur le téléphone », puis le serveur
  // confirme le paiement et émet les tickets. Avec un vrai prestataire, c'est
  // sa notification (webhook) qui déclenchera cette confirmation.
  useEffect(() => {
    if (status !== "pending") return;
    let cancelled = false;
    const t = window.setTimeout(async () => {
      try {
        const res = await confirmDemoPayment({ orderId: order.orderId, accessToken: order.accessToken, method });
        if (cancelled) return;
        if (!res.ok) {
          setError(res.error);
          setStatus("idle");
          return;
        }
        setIssued(res.tickets);
        setStatus("done");
      } catch {
        if (!cancelled) {
          setError(NETWORK_ERROR);
          setStatus("idle");
        }
      }
    }, 3500);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [status, order, method]);

  const methods: { id: Method | "card"; name: string; detail: string; disabled?: boolean }[] = [
    { id: "flooz", name: "Flooz", detail: "Moov Africa" },
    { id: "mixx", name: "Mixx by Yas", detail: "Yas Togo" },
    { id: "card", name: "Carte bancaire", detail: "Bientôt disponible", disabled: true },
  ];

  return (
    <div>
      <h1 className="type-display text-[clamp(2.5rem,6vw,4rem)]">Comment tu paies ?</h1>
      <p className="mt-3 inline-flex rounded-full bg-cyan/10 px-3 py-1 text-sm text-cyan">
        Mode démo : aucun argent ne sera débité
      </p>

      <AnimatePresence mode="wait" initial={false}>
        {status === "idle" ? (
          <motion.div key="choose" exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }}>
            <fieldset className="mt-8">
              <legend className="sr-only">Moyen de paiement</legend>
              <div className="grid gap-3">
                {methods.map((m) => {
                  const selected = method === m.id;
                  return (
                    <label
                      key={m.id}
                      className={`flex items-center gap-4 rounded-2xl border p-4 transition-colors duration-300 ${
                        m.disabled
                          ? "cursor-not-allowed border-ligne opacity-50"
                          : selected
                            ? "cursor-pointer border-violet/70 bg-violet/10"
                            : "cursor-pointer border-ligne hover:border-blanc/25"
                      }`}
                    >
                      <input
                        type="radio"
                        name="method"
                        value={m.id}
                        checked={selected}
                        disabled={m.disabled}
                        onChange={() => m.id !== "card" && setMethod(m.id)}
                        className="sr-only"
                      />
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-haute">
                        {m.id === "card" ? <CreditCard className="size-5" aria-hidden /> : <Smartphone className="size-5" aria-hidden />}
                      </span>
                      <span className="flex-1">
                        <span className="block font-semibold">{m.name}</span>
                        <span className="block text-sm text-gris">{m.detail}</span>
                      </span>
                      <span
                        className={`size-5 shrink-0 rounded-full border transition-all ${selected ? "border-[6px] border-violet" : "border-ligne"}`}
                        aria-hidden
                      />
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="mt-6 rounded-2xl border border-[#fb7185]/40 bg-[#fb7185]/10 p-4 text-sm text-[#fda4af]">
                {error}
              </p>
            )}

            <p className="mt-6 text-gris">
              On va envoyer une demande de paiement au <span className="text-blanc">+228 {formatPhone(phone)}</span>.{" "}
              <button type="button" onClick={onBack} className="text-blanc underline underline-offset-4">
                Changer
              </button>
            </p>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setStatus("pending");
              }}
              className="mt-8 w-full rounded-full bg-violet-fort py-4 font-semibold text-white transition-colors duration-300 hover:bg-violet sm:w-auto sm:px-10"
            >
              Payer {group(total)} FCFA avec {label}
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="wait"
            className="mt-8 rounded-[28px] border border-ligne bg-surface p-8 text-center"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            role="status"
            aria-live="polite"
          >
            <AnimatePresence mode="wait" initial={false}>
              {status === "pending" ? (
                <motion.div key="p" exit={{ opacity: 0, scale: 0.95 }}>
                  <LoaderCircle className="mx-auto size-14 animate-spin text-violet" aria-hidden />
                  <p className="mt-6 text-xl font-semibold">Valide le paiement sur ton téléphone</p>
                  <p className="mx-auto mt-2 max-w-sm text-gris">
                    Tu vas recevoir une demande {label} de {group(total)} FCFA. Tape ton code secret pour confirmer.
                  </p>
                </motion.div>
              ) : (
                <motion.div key="d" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: EASE }}>
                  <motion.span
                    className="mx-auto grid size-14 place-items-center rounded-full bg-cyan text-nuit"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 320, damping: 18 }}
                  >
                    <Check className="size-7" aria-hidden />
                  </motion.span>
                  <p className="mt-6 text-xl font-semibold">Paiement reçu</p>
                  <p className="mt-2 text-gris">On prépare ton ticket…</p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TicketsStep({
  refCode,
  firstName,
  tickets,
  title,
  start,
  place,
}: {
  refCode: string;
  firstName: string;
  tickets: IssuedTicket[];
  title: string;
  start: string;
  place: string;
}) {
  return (
    <div>
      <motion.span
        className="grid size-14 place-items-center rounded-full bg-cyan text-nuit"
        initial={{ scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 16, delay: 0.1 }}
      >
        <Check className="size-7" aria-hidden />
      </motion.span>
      <h1 className="type-display mt-6 text-[clamp(2.5rem,6vw,4rem)]">C&apos;est bon, {firstName} !</h1>
      <p className="mt-3 max-w-lg text-lg text-gris">
        {tickets.length > 1 ? `Tes ${tickets.length} tickets sont prêts` : "Ton ticket est prêt"}. Montre le QR code à
        l&apos;entrée, sur ton téléphone ou imprimé. Commande n° <span className="text-blanc">{refCode}</span>.
      </p>
      <p className="mt-4 inline-flex rounded-full bg-cyan/10 px-3 py-1 text-sm text-cyan">
        Mode démo : aucun paiement réel, aucun message envoyé
      </p>

      <ul className="no-scrollbar -mx-4 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {tickets.map((t, i) => (
          <motion.li
            key={t.code}
            className="w-[17.5rem] shrink-0 snap-start"
            initial={{ opacity: 0, y: 40, rotate: 2 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: 0.7, ease: EASE, delay: 0.25 + i * 0.1 }}
          >
            <TicketCard
              ticket={t}
              title={title}
              when={`${longDate(start)}, ${time(start)}`}
              place={place}
              index={i}
              count={tickets.length}
            />
          </motion.li>
        ))}
      </ul>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/mes-tickets"
          className="rounded-full border border-ligne px-6 py-3.5 font-semibold transition-colors hover:border-blanc/30"
        >
          Voir mes tickets
        </Link>
        <Link href="/" className="rounded-full bg-blanc px-6 py-3.5 font-semibold text-nuit">
          Découvrir d&apos;autres sorties
        </Link>
      </div>
    </div>
  );
}
