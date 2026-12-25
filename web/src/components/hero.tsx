"use client";

import { ArrowUpRight, Search } from "lucide-react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import type { EventItem } from "@/data/events";
import { time } from "@/lib/format";
import { useEventFilter } from "./event-filter";
import { EASE, scrollToId } from "./providers";
import { TicketStack } from "./ticket-stack";

export function Hero({ next }: { next: EventItem[] }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { today, setQuery, setFilter, setDay } = useEventFilter();
  const tonight = next.find((e) => e.start.startsWith(today));
  const [q, setQ] = useState("");

  // Parallaxe : la photo glisse moins vite que le texte en quittant le hero
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "22%"]);
  const contentY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -90]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.65], [1, 0]);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    setFilter("tout");
    setQuery(q);
    scrollToId("a-l-affiche");
  };

  return (
    <section
      ref={ref}
      id="top"
      className="relative isolate flex min-h-[100svh] items-end overflow-hidden pt-32 pb-12 sm:pb-20"
    >
      {/* Photo plein cadre (retournée pour placer le cœur à droite, loin du texte) */}
      <motion.div style={{ y: imgY }} className="absolute inset-0 -z-20 will-change-transform">
        <motion.div
          className="absolute inset-0"
          initial={{ scale: 1.14, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.8, ease: EASE }}
        >
          <Image
            src="/images/hero.jpg"
            alt="Le public d'un concert fait des cœurs avec les mains sous les projecteurs"
            fill
            preload
            sizes="100vw"
            className="-scale-x-100 object-cover object-[50%_40%]"
          />
        </motion.div>
      </motion.div>
      {/* Les dégradés restent fixes : le bas du hero se fond toujours dans la page */}
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-nuit via-nuit/60 to-nuit/25" />
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-nuit/85 via-nuit/30 to-transparent" />

      <motion.div
        style={{ y: contentY, opacity: contentOpacity }}
        className="site-container grid grid-cols-[minmax(0,1fr)] items-end gap-12 lg:grid-cols-[minmax(0,1fr)_auto]"
      >
        <div className="max-w-3xl">
          <h1 className="type-display text-[clamp(3.75rem,min(19vw,20svh),10rem)]">
            {["On va où", "ce soir ?"].map((line, i) => (
              <span key={line} className="block overflow-hidden pb-[0.1em] -mb-[0.1em]">
                <motion.span
                  className="block"
                  initial={{ y: "108%" }}
                  animate={{ y: "0%" }}
                  transition={{ duration: 1.1, ease: EASE, delay: 0.35 + i * 0.12 }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.p
            className="mt-6 max-w-[34rem] text-lg leading-relaxed text-blanc/80 sm:text-xl"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.8 }}
          >
            Concerts, soirées, festivals, matchs… Tout ce qui se passe au Togo, avec les prix
            affichés. Pas besoin de compte pour regarder.
          </motion.p>

          {next.length === 0 ? (
            /* Catalogue encore vide : on invite plutôt qu'une recherche qui ne trouverait rien */
            <motion.div
              className="mt-8 flex flex-wrap gap-3"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: EASE, delay: 0.95 }}
            >
              <Link
                href="/organisateur/connexion"
                className="rounded-full bg-violet-fort px-6 py-3.5 font-semibold text-white transition-colors duration-300 hover:bg-violet"
              >
                Publier un événement
              </Link>
              <button
                type="button"
                onClick={() => scrollToId("comment-ca-marche")}
                className="rounded-full border border-ligne bg-nuit/40 px-6 py-3.5 font-semibold backdrop-blur transition-colors duration-300 hover:border-blanc/30"
              >
                Comment ça marche
              </button>
            </motion.div>
          ) : (
          <>
          <motion.form
            role="search"
            onSubmit={search}
            className="mt-8 flex w-full max-w-xl items-center gap-2 rounded-full border border-ligne bg-nuit/55 p-1.5 pl-5 backdrop-blur-xl transition-[border-color,box-shadow] duration-300 focus-within:border-violet/70 focus-within:shadow-[0_0_0_4px_rgb(139_92_246/0.18)]"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.95 }}
          >
            <Search className="size-5 shrink-0 text-gris" aria-hidden />
            <label htmlFor="hero-search" className="sr-only">
              Rechercher un événement
            </label>
            <input
              id="hero-search"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Artiste, soirée, lieu…"
              className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-blanc outline-none placeholder:text-gris [&::-webkit-search-cancel-button]:hidden"
            />
            <button
              type="submit"
              className="shrink-0 rounded-full bg-violet-fort px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-300 hover:bg-violet"
            >
              Rechercher
            </button>
          </motion.form>

          <motion.div
            className="mt-5 flex flex-wrap gap-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.9, delay: 1.1 }}
          >
            <QuickChip
              onClick={() => {
                setDay(today);
                scrollToId("cette-semaine");
              }}
            >
              Ce soir
            </QuickChip>
            <QuickChip
              onClick={() => {
                setDay("week-end");
                scrollToId("cette-semaine");
              }}
            >
              Ce week-end
            </QuickChip>
            <QuickChip
              onClick={() => {
                setQuery("");
                setFilter("gratuit");
                scrollToId("a-l-affiche");
              }}
            >
              Gratuit
            </QuickChip>
          </motion.div>
          </>
          )}

          {/* Sur mobile, la pile de tickets laisse place à un raccourci vers la sortie du soir */}
          {tonight && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 1.25 }} className="lg:hidden">
              <Link
                href={`/evenement/${tonight.slug}`}
                transitionTypes={["nav-forward"]}
                className="mt-6 flex items-center gap-3 rounded-2xl border border-ligne bg-nuit/55 p-2.5 pr-4 backdrop-blur-xl active:scale-[0.98]"
              >
                <span className="relative size-12 shrink-0 overflow-hidden rounded-xl">
                  <Image src={tonight.image} alt="" fill sizes="48px" className="object-cover" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-xs text-cyan">
                    <span className="size-1.5 animate-pulse rounded-full bg-cyan" aria-hidden />
                    Ce soir, {time(tonight.start)}
                  </span>
                  <span className="block truncate font-semibold">{tonight.title}</span>
                </span>
                <ArrowUpRight className="size-5 shrink-0 text-blanc/70" aria-hidden />
              </Link>
            </motion.div>
          )}
        </div>

        {/* Les prochains événements, empilés comme des tickets */}
        {next.length > 0 && (
          <motion.div
            className="hidden lg:block"
            initial={{ opacity: 0, x: 70, rotate: -5 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            transition={{ duration: 1.2, ease: EASE, delay: 1.05 }}
          >
            <TicketStack events={next} />
          </motion.div>
        )}
      </motion.div>
    </section>
  );
}

function QuickChip({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-ligne bg-nuit/40 px-4 py-2 text-sm text-blanc/85 backdrop-blur transition-colors duration-300 hover:border-blanc/30 hover:text-blanc"
    >
      {children}
    </button>
  );
}
