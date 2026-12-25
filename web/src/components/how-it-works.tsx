"use client";

import { Check, LoaderCircle, Minus, Plus } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useInView,
  useScroll,
  useSpring,
} from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { featured } from "@/data/events";
import { price } from "@/lib/format";
import { fakeQr } from "@/lib/qr";
import { EASE } from "./providers";
import { Reveal, RevealLines } from "./reveal";

const steps = [
  {
    title: "Choisis ta place",
    text: "Standard, VIP ou VVIP : les prix et les places restantes sont affichés avant de commencer. Pas de surprise à la fin.",
  },
  {
    title: "Paie avec ton téléphone",
    text: "Flooz ou Mixx by Yas. Tu valides sur ton téléphone et c'est réglé. Ton compte se crée à ce moment-là, avec ton numéro.",
  },
  {
    title: "Montre ton QR code à l'entrée",
    text: "Ton ticket arrive par email et reste dans ton espace. À l'entrée, un scan et tu es dedans. Chaque code ne passe qu'une seule fois.",
  },
];

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const stepsRef = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: stepsRef, offset: ["start 0.6", "end 0.6"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  return (
    <section id="comment-ca-marche" className="site-container section-y">
      <div className="grid gap-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-20">
        {/* Téléphone qui suit le défilement (ordinateur) */}
        <div className="hidden lg:block">
          <div className="sticky top-0 flex h-svh items-center justify-center">
            <Phone step={active} />
          </div>
        </div>

        <div>
          {/* Le titre ouvre la colonne des étapes : pas de grand vide à côté du téléphone */}
          <div className="lg:pt-[14svh]">
            <RevealLines
              lines={["Ton ticket en", "moins d'une minute"]}
              className="type-display text-[clamp(3rem,6vw,5.25rem)]"
            />
            <Reveal delay={0.1}>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-gris">
                Aucune application à installer : tout se passe dans ton navigateur, sur ton téléphone ou ton ordinateur.
              </p>
            </Reveal>
          </div>

          <div className="relative mt-14 lg:mt-6">
            {/* Fil de progression */}
            <div className="absolute top-0 bottom-0 left-[1.15rem] hidden w-px bg-ligne lg:block" aria-hidden>
              <motion.div style={{ scaleY: progress }} className="h-full w-full origin-top bg-violet" />
            </div>

            <ol ref={stepsRef} className="space-y-16 lg:space-y-0">
              {steps.map((s, i) => (
                <Step key={s.title} index={i} active={active === i} onActive={() => setActive(i)} {...s} />
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

function Step({
  index,
  title,
  text,
  active,
  onActive,
}: {
  index: number;
  title: string;
  text: string;
  active: boolean;
  onActive: () => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const centered = useInView(ref, { margin: "-45% 0px -45% 0px" });

  useEffect(() => {
    if (centered) onActive();
  }, [centered, onActive]);

  return (
    <li ref={ref} className="lg:flex lg:min-h-[52svh] lg:items-center">
      <Reveal>
        <div className="flex gap-6 lg:gap-8">
          <span
            className={`type-display relative z-10 grid size-[2.3rem] shrink-0 place-items-center rounded-full border text-xl leading-none transition-colors duration-500 ${
              active ? "border-violet bg-violet text-white" : "border-ligne bg-nuit text-gris"
            }`}
          >
            {index + 1}
          </span>
          <div className="max-w-md">
            <h3
              className={`type-display text-[clamp(2rem,4vw,3rem)] transition-colors duration-500 ${
                active ? "lg:text-blanc" : "lg:text-blanc/45"
              }`}
            >
              {title}
            </h3>
            <p className="mt-4 text-lg leading-relaxed text-gris">{text}</p>
          </div>
        </div>
        {/* Sur mobile : l'écran correspondant, sous chaque étape */}
        <div className="mt-8 flex justify-center lg:hidden">
          <Phone step={index} compact />
        </div>
      </Reveal>
    </li>
  );
}

/* ------------------------------------------------------------------ */

function Phone({ step, compact = false }: { step: number; compact?: boolean }) {
  return (
    <div
      className={`relative rounded-[46px] border border-ligne bg-[#050507] p-2.5 shadow-[0_40px_120px_-40px_rgb(139_92_246/0.55)] ${
        compact ? "h-[540px] w-[270px]" : "h-[min(640px,86svh)] w-[316px]"
      }`}
    >
      <div className="absolute top-4 left-1/2 z-20 h-6 w-24 -translate-x-1/2 rounded-full bg-black" aria-hidden />
      <div className="relative h-full overflow-hidden rounded-[38px] bg-nuit">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            className="absolute inset-0"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ duration: 0.45, ease: EASE }}
          >
            {step === 0 && <ScreenChoose />}
            {step === 1 && <ScreenPay />}
            {step === 2 && <ScreenTicket />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function ScreenChoose() {
  return (
    <div className="flex h-full flex-col">
      <div className="relative h-40 shrink-0">
        <Image src={featured.image} alt="" fill sizes="316px" className="object-cover" />
        <div className="absolute inset-0 bg-linear-to-t from-nuit to-transparent" />
        <div className="absolute bottom-3 left-5 right-5">
          <p className="type-display text-2xl">{featured.title.join(" ")}</p>
          <p className="text-xs text-blanc/75">12 et 13 déc., Lomé</p>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        {featured.tiers.slice(0, 2).map((t, i) => (
          <div
            key={t.name}
            className={`mb-3 flex items-center justify-between rounded-2xl border p-3.5 ${
              i === 0 ? "border-violet/70 bg-violet/10" : "border-ligne"
            }`}
          >
            <div>
              <p className="text-sm font-semibold">{t.name}</p>
              <p className="text-xs text-gris">{price(t.price)}</p>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <span className="grid size-7 place-items-center rounded-full border border-ligne text-gris">
                <Minus className="size-3.5" aria-hidden />
              </span>
              <span className="w-3 text-center font-semibold">{i === 0 ? 2 : 0}</span>
              <span className="grid size-7 place-items-center rounded-full bg-blanc text-nuit">
                <Plus className="size-3.5" aria-hidden />
              </span>
            </div>
          </div>
        ))}
        <div className="mt-auto">
          <div className="mb-3 flex justify-between text-sm">
            <span className="text-gris">Total</span>
            <span className="font-semibold">{price(10000)}</span>
          </div>
          <div className="rounded-full bg-violet-fort py-3 text-center text-sm font-semibold">Continuer</div>
        </div>
      </div>
    </div>
  );
}

function ScreenPay() {
  const [paid, setPaid] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setPaid(true), 1800);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="flex h-full flex-col p-5 pt-14">
      <p className="type-display text-3xl">Paiement</p>
      <p className="mt-1 text-sm text-gris">{price(10000)} pour 2 tickets Standard</p>
      <div className="mt-6 space-y-2.5">
        {["Flooz", "Mixx by Yas", "Carte bancaire"].map((m, i) => (
          <div
            key={m}
            className={`flex items-center justify-between rounded-2xl border p-3.5 text-sm ${
              i === 0 ? "border-violet/70 bg-violet/10" : "border-ligne text-gris"
            }`}
          >
            <span className={i === 0 ? "font-semibold text-blanc" : undefined}>{m}</span>
            <span
              className={`size-4 rounded-full border ${i === 0 ? "border-[5px] border-violet" : "border-ligne"}`}
              aria-hidden
            />
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-gris">Numéro : +228 90 •• •• 12</p>

      <div className="mt-auto rounded-2xl bg-surface p-4">
        <AnimatePresence mode="wait" initial={false}>
          {paid ? (
            <motion.div
              key="ok"
              className="flex items-center gap-3"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
            >
              <span className="grid size-9 place-items-center rounded-full bg-cyan text-nuit">
                <Check className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold">Paiement reçu</p>
                <p className="text-xs text-gris">Ton ticket est prêt</p>
              </div>
            </motion.div>
          ) : (
            <motion.div key="wait" className="flex items-center gap-3" exit={{ opacity: 0 }}>
              <LoaderCircle className="size-9 animate-spin text-violet" aria-hidden />
              <div>
                <p className="text-sm font-semibold">Valide sur ton téléphone</p>
                <p className="text-xs text-gris">Tape ton code secret Flooz</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

const QR = fakeQr(20261212);

function ScreenTicket() {
  return (
    <div className="flex h-full flex-col p-5 pt-14">
      <p className="type-display text-3xl">Mes tickets</p>
      <div className="mt-5 flex flex-1 flex-col">
        <div className="ticket-top rounded-t-[22px] bg-blanc p-5 text-nuit">
          <p className="text-xs font-medium text-nuit/60">Standard, 2 personnes</p>
          <p className="type-display mt-1 text-2xl">{featured.title.join(" ")}</p>
          <p className="text-xs text-nuit/60">Sam. 12 déc., 16h, Esplanade de la plage</p>
        </div>
        <div className="ticket-stub flex flex-1 flex-col items-center justify-center rounded-b-[22px] bg-blanc p-5 text-nuit [&::before]:opacity-40 [&::before]:invert">
          <svg viewBox={`0 0 ${QR.length} ${QR.length}`} className="size-36" shapeRendering="crispEdges" aria-label="QR code du ticket">
            {QR.flatMap((row, r) =>
              row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#09090b" /> : null)),
            )}
          </svg>
          <p className="mt-3 text-xs text-nuit/60">Afi K., réf. LSF-7Q2K</p>
        </div>
        <div className="mt-4 flex items-center justify-center gap-2 rounded-full bg-cyan/15 py-2.5 text-sm font-medium text-cyan">
          <Check className="size-4" aria-hidden />
          Ticket valide
        </div>
      </div>
    </div>
  );
}
