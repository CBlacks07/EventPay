"use client";

import { Banknote, ScanLine, Wallet } from "lucide-react";
import { animate, motion, useInView, useReducedMotion, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { group } from "@/lib/format";
import { EASE } from "./providers";
import { Reveal, RevealLines } from "./reveal";

const points = [
  {
    icon: Banknote,
    title: "5 % par ticket vendu",
    text: "Publier ne coûte rien. Et rien du tout sur les événements gratuits.",
  },
  {
    icon: Wallet,
    title: "Ton argent sur ton Mobile Money",
    text: "Tu vois en direct ce que tu as gagné et tu demandes ton reversement quand tu veux.",
  },
  {
    icon: ScanLine,
    title: "Le contrôle sur téléphone",
    text: "Ton équipe scanne les QR codes à l'entrée. Un ticket ne passe qu'une seule fois.",
  },
];

// Ventes des 7 derniers jours (fictives)
const sales = [18, 26, 21, 44, 38, 71, 94];

export function Organizers() {
  const visualRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: visualRef, offset: ["start end", "end start"] });
  const photoY = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [60, -60]);

  return (
    <section id="organisateurs" className="site-container py-24 sm:py-36">
      <div className="grid items-center gap-16 lg:grid-cols-2 lg:gap-24">
        <div>
          <RevealLines
            lines={["Tu organises", "un événement ?"]}
            className="type-display text-[clamp(3rem,7vw,5.75rem)]"
          />
          <Reveal delay={0.1}>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-gris">
              Publie-le en dix minutes depuis ton téléphone et commence à vendre le jour même. Tu suis tes
              ventes en direct, sans attendre la fin de la soirée pour savoir combien tu as fait.
            </p>
          </Reveal>

          <ul className="mt-10 space-y-6">
            {points.map(({ icon: Icon, title, text }, i) => (
              <li key={title}>
                <Reveal delay={0.15 + i * 0.08} className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-ligne bg-surface text-violet">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-semibold">{title}</p>
                    <p className="mt-1 text-gris">{text}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>

          <Reveal delay={0.4}>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link
                href="/organisateur"
                className="rounded-full bg-violet-fort px-6 py-3.5 font-semibold text-white transition-colors duration-300 hover:bg-violet"
              >
                Publier mon événement
              </Link>
              <a
                href="#organisateurs"
                className="rounded-full border border-ligne px-6 py-3.5 font-semibold text-blanc transition-colors duration-300 hover:border-blanc/30"
              >
                Parler à l&apos;équipe
              </a>
            </div>
          </Reveal>
        </div>

        {/* Visuel : photo + tableau de bord qui se remplit */}
        <div ref={visualRef} className="relative pb-24 sm:pb-16 lg:pb-0">
          <motion.div
            style={{ y: photoY }}
            className="relative ml-auto aspect-[4/5] w-[78%] overflow-hidden rounded-[32px]"
          >
            <Image
              src="/images/organisateurs.jpg"
              alt="Une personne filme la scène avec son téléphone pendant un concert"
              fill
              sizes="(min-width: 1024px) 40vw, 80vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-nuit/25" />
          </motion.div>
          <div className="absolute bottom-0 left-0 w-[86%] sm:w-[72%] lg:-bottom-6">
            <Dashboard />
          </div>
        </div>
      </div>
    </section>
  );
}

function Counter({ to, play, suffix = "" }: { to: number; play: boolean; suffix?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!play) return;
    const controls = animate(0, to, { duration: 1.6, ease: EASE, onUpdate: (v) => setN(Math.round(v)) });
    return () => controls.stop();
  }, [play, to]);
  return (
    <>
      {group(n)}
      {suffix}
    </>
  );
}

function Dashboard() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const max = Math.max(...sales);

  return (
    <motion.div
      ref={ref}
      className="rounded-[28px] border border-ligne bg-surface/90 p-5 shadow-[0_40px_100px_-30px_rgb(0_0_0/0.9)] backdrop-blur-2xl sm:p-6"
      initial={{ opacity: 0, y: 50 }}
      animate={inView ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.9, ease: EASE }}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold">Afro Night Vol. 7</p>
          <p className="text-sm text-gris">Vendredi 4 décembre</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan/15 px-2.5 py-1 text-xs font-medium text-cyan">
          <span className="size-1.5 animate-pulse rounded-full bg-cyan" aria-hidden />
          En vente
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4">
        <div>
          <p className="text-sm text-gris">Tickets vendus</p>
          <p className="type-display mt-1 text-4xl">
            <Counter to={412} play={inView} />
            <span className="text-xl text-gris"> / 500</span>
          </p>
        </div>
        <div>
          <p className="text-sm text-gris">Recettes</p>
          <p className="type-display mt-1 text-3xl sm:text-4xl">
            <Counter to={1236000} play={inView} />
          </p>
          <p className="text-xs text-gris">FCFA</p>
        </div>
      </div>

      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-nuit">
        <motion.div
          className="h-full origin-left rounded-full bg-violet"
          initial={{ scaleX: 0 }}
          animate={inView ? { scaleX: 412 / 500 } : undefined}
          transition={{ duration: 1.6, ease: EASE }}
        />
      </div>

      <div className="mt-6">
        <p className="text-sm text-gris">Ventes des 7 derniers jours</p>
        <div className="mt-3 flex h-20 items-end gap-2">
          {sales.map((s, i) => (
            <motion.div
              key={i}
              className={`flex-1 origin-bottom rounded-md ${i === sales.length - 1 ? "bg-cyan" : "bg-blanc/15"}`}
              style={{ height: `${(s / max) * 100}%` }}
              initial={{ scaleY: 0 }}
              animate={inView ? { scaleY: 1 } : undefined}
              transition={{ duration: 0.8, ease: EASE, delay: 0.3 + i * 0.06 }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}
