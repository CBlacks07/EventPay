"use client";

import { MapPin } from "lucide-react";
import {
  motion,
  useMotionTemplate,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useSyncExternalStore } from "react";
import type { Tier } from "@/data/event-details";
import { featured } from "@/data/events";
import { price } from "@/lib/format";
import { Reveal, RevealLines } from "./reveal";

const noopSubscribe = () => () => {};

/** « Dans 14 jours », calculé dans le navigateur uniquement (rien côté serveur) */
function useCountdown(iso: string) {
  return useSyncExternalStore(
    noopSubscribe,
    () => {
      const days = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
      if (days < 0) return null;
      return days === 0 ? "C'est aujourd'hui" : days === 1 ? "C'est demain" : `Dans ${days} jours`;
    },
    () => null,
  );
}

export function Featured({ tiers }: { tiers: Tier[] }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const countdown = useCountdown(featured.start);

  // L'image s'ouvre jusqu'aux bords de l'écran pendant qu'on fait défiler
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.15"] });
  const v = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [9, 0]);
  const h = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [7, 0]);
  const r = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [40, 0]);
  const clipPath = useMotionTemplate`inset(${v}% ${h}% ${v}% ${h}% round ${r}px)`;
  const scale = useTransform(scrollYProgress, [0, 1], reduce ? [1, 1] : [1.25, 1]);

  return (
    <section ref={ref} className="relative isolate overflow-hidden">
      <motion.div style={{ clipPath }} className="absolute inset-0 -z-10">
        <motion.div style={{ scale }} className="absolute inset-0">
          <Image
            src={featured.image}
            alt="Une foule sous des lasers colorés pendant un festival"
            fill
            sizes="100vw"
            className="object-cover"
          />
        </motion.div>
        <div className="absolute inset-0 bg-linear-to-t from-nuit via-nuit/50 to-nuit/40" />
        <div className="absolute inset-0 bg-linear-to-r from-nuit/80 to-transparent" />
      </motion.div>

      <div className="site-container grid min-h-[100svh] items-end gap-10 py-24 sm:py-32 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16">
        <div>
          <Reveal>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-blanc/80">
              <span>L&apos;événement de décembre</span>
              {countdown && (
                <span className="inline-flex items-center gap-2 rounded-full bg-cyan/15 px-3 py-1 font-medium text-cyan">
                  <span className="size-1.5 rounded-full bg-cyan" aria-hidden />
                  {countdown}
                </span>
              )}
            </p>
          </Reveal>
          <RevealLines
            lines={featured.title}
            className="type-display mt-5 text-[clamp(3.5rem,11vw,9rem)]"
            delay={0.05}
          />
          <Reveal delay={0.2}>
            <p className="mt-6 text-xl font-medium">{featured.dates}</p>
            <p className="mt-2 flex items-center gap-2 text-blanc/75">
              <MapPin className="size-4" aria-hidden />
              {featured.place}
            </p>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-blanc/80">{featured.pitch}</p>
          </Reveal>
        </div>

        <Reveal delay={0.25} y={40}>
          <div className="rounded-[28px] border border-ligne bg-nuit/70 p-6 backdrop-blur-2xl sm:p-7">
            <p className="text-lg font-semibold">Choisis ta place</p>
            <ul className="mt-5 divide-y divide-ligne">
              {tiers.map((t) => (
                <li key={t.name} className="flex items-start justify-between gap-4 py-4">
                  <div>
                    <p className={`font-semibold ${t.status === "soldout" ? "text-gris" : ""}`}>{t.name}</p>
                    <p className="mt-0.5 text-sm text-gris">{t.detail}</p>
                    {t.status === "few" && (
                      <p className="mt-2 text-sm font-medium text-cyan">Plus que {t.left} places</p>
                    )}
                  </div>
                  <p className="shrink-0 text-right whitespace-nowrap">
                    <span
                      className={`font-semibold ${t.status === "soldout" ? "text-gris line-through decoration-gris/60" : ""}`}
                    >
                      {price(t.price)}
                    </span>
                    {t.status === "soldout" && (
                      <span className="mt-1 block text-sm font-medium text-gris">Complet</span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
            <Link
              href={`/evenement/${featured.slug}`}
              className="mt-4 flex w-full items-center justify-center rounded-full bg-violet-fort py-3.5 font-semibold text-white transition-colors duration-300 hover:bg-violet"
            >
              Choisir mes places
            </Link>
            <p className="mt-3 text-center text-sm text-gris">Flooz, Mixx by Yas ou carte bancaire</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
