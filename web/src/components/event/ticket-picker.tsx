"use client";

import { Minus, Plus, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion, useInView, useMotionValueEvent, useScroll } from "motion/react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { Tier } from "@/data/event-details";
import { group, price } from "@/lib/format";
import { EASE, scrollToId } from "../providers";
import { ShareButtons } from "./share-buttons";

const MAX_PER_TIER = 10;

export function TicketPicker({ tiers, title, slug }: { tiers: Tier[]; title: string; slug: string }) {
  const router = useRouter();
  const [qty, setQty] = useState<number[]>(() => tiers.map(() => 0));
  const boxRef = useRef<HTMLDivElement>(null);
  const boxInView = useInView(boxRef, { margin: "0px 0px -20% 0px" });

  // Barre d'achat mobile : visible une fois le hero passé, cachée quand le sélecteur est à l'écran
  const { scrollY } = useScroll();
  const [pastHero, setPastHero] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setPastHero(y > 420));

  const count = qty.reduce((a, b) => a + b, 0);
  const total = qty.reduce((sum, q, i) => sum + q * tiers[i].price, 0);
  const free = tiers.every((t) => t.price === 0);
  const from = Math.min(...tiers.filter((t) => t.status !== "soldout").map((t) => t.price));

  const change = (i: number, d: number) => {
    setQty((q) => q.map((v, j) => (j === i ? Math.max(0, Math.min(MAX_PER_TIER, v + d)) : v)));
  };

  return (
    <>
      <motion.div
        ref={boxRef}
        id="billets"
        className="scroll-mt-28 rounded-[28px] border border-ligne bg-surface p-6 sm:p-7"
        initial={{ opacity: 0, y: 36 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: EASE, delay: 0.6 }}
      >
        <h2 className="text-xl font-semibold">{free ? "Réserve ta place" : "Choisis tes places"}</h2>

        <ul className="mt-5 space-y-3">
          {tiers.map((t, i) => {
            const soldout = t.status === "soldout";
            const selected = qty[i] > 0;
            return (
              <li
                key={t.name}
                className={`rounded-2xl border p-4 transition-colors duration-300 ${
                  selected ? "border-violet/70 bg-violet/10" : "border-ligne"
                } ${soldout ? "opacity-60" : ""}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-semibold">{t.name}</p>
                    <p className="mt-0.5 text-sm text-gris">{t.detail}</p>
                    <p className="mt-2 text-sm font-semibold">
                      {soldout ? <span className="text-gris line-through">{price(t.price)}</span> : price(t.price)}
                    </p>
                    {t.status === "few" && <p className="mt-1 text-sm font-medium text-cyan">Plus que {t.left} places</p>}
                    {soldout && <p className="mt-1 text-sm font-medium text-gris">Complet</p>}
                  </div>

                  {!soldout && (
                    <div className="flex shrink-0 items-center gap-2.5" role="group" aria-label={`Nombre de tickets ${t.name}`}>
                      <button
                        type="button"
                        onClick={() => change(i, -1)}
                        disabled={qty[i] === 0}
                        aria-label={`Retirer un ticket ${t.name}`}
                        className="grid size-9 place-items-center rounded-full border border-ligne transition-colors hover:border-blanc/30 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Minus className="size-4" aria-hidden />
                      </button>
                      <span className="relative w-5 overflow-hidden text-center font-semibold tabular-nums" aria-live="polite">
                        <AnimatePresence mode="popLayout" initial={false}>
                          <motion.span
                            key={qty[i]}
                            className="block"
                            initial={{ y: 12, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: -12, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                          >
                            {qty[i]}
                          </motion.span>
                        </AnimatePresence>
                      </span>
                      <button
                        type="button"
                        onClick={() => change(i, 1)}
                        disabled={qty[i] >= MAX_PER_TIER}
                        aria-label={`Ajouter un ticket ${t.name}`}
                        className="grid size-9 place-items-center rounded-full bg-blanc text-nuit transition-colors hover:bg-white disabled:opacity-35"
                      >
                        <Plus className="size-4" aria-hidden />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 flex items-baseline justify-between border-t border-ligne pt-5">
          <span className="text-gris">
            {count === 0 ? "Total" : `${count} ticket${count > 1 ? "s" : ""}`}
          </span>
          <span className="type-display text-3xl">{free ? "Gratuit" : `${group(total)} FCFA`}</span>
        </div>

        <button
          type="button"
          disabled={count === 0}
          onClick={() => router.push(`/commande?e=${slug}&q=${qty.join("-")}`)}
          className="mt-5 w-full rounded-full bg-violet-fort py-4 font-semibold text-white transition-colors duration-300 hover:bg-violet disabled:cursor-not-allowed disabled:bg-surface-haute disabled:text-gris"
        >
          {count === 0 ? "Choisis au moins un ticket" : free ? "Réserver" : "Continuer vers le paiement"}
        </button>


        <p className="mt-4 flex items-start gap-2 text-sm text-gris">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-violet" aria-hidden />
          {free
            ? "Rien à payer : tu réserves avec ton numéro et tu reçois ton QR code."
            : "Paiement par Flooz, Mixx by Yas ou carte. Ton compte se crée au moment de payer, avec ton numéro."}
        </p>

        <div className="mt-6 border-t border-ligne pt-5">
          <p className="mb-3 text-sm font-medium">Partage avec tes amis</p>
          <ShareButtons title={title} />
        </div>
      </motion.div>

      {/* Barre d'achat fixée en bas sur mobile */}
      <AnimatePresence>
        {pastHero && !boxInView && (
          <motion.div
            className="fixed inset-x-0 bottom-0 z-40 border-t border-ligne bg-nuit/85 backdrop-blur-xl lg:hidden"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.4, ease: EASE }}
          >
            <div className="site-container flex items-center justify-between gap-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div>
                <p className="text-xs text-gris">{count > 0 ? `${count} ticket${count > 1 ? "s" : ""}` : free ? "Entrée" : "À partir de"}</p>
                <p className="font-semibold">{free ? "Gratuit" : count > 0 ? `${group(total)} FCFA` : price(from)}</p>
              </div>
              <button
                type="button"
                onClick={() => scrollToId("billets")}
                className="rounded-full bg-violet-fort px-6 py-3 text-sm font-semibold text-white"
              >
                {free ? "Réserver" : "Choisir mes places"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
