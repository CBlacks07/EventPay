"use client";

import { X } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion, useInView } from "motion/react";
import { useMemo, useRef } from "react";
import { filters, matches, type EventItem } from "@/data/events";
import { EventCard } from "./event-card";
import { useEventFilter } from "./event-filter";
import { EASE } from "./providers";
import { Reveal, RevealLines } from "./reveal";

export function EventsSection({ events }: { events: EventItem[] }) {
  const { filter, setFilter, query, setQuery } = useEventFilter();
  const gridRef = useRef<HTMLUListElement>(null);
  const inView = useInView(gridRef, { once: true, margin: "0px 0px -10% 0px" });

  // Sans filtre : la sélection populaire. Avec filtre ou recherche : tout le catalogue.
  const list = useMemo(() => {
    if (filter === "tout" && !query.trim()) return events.filter((e) => e.popular);
    return events.filter((e) => matches(e, filter, query));
  }, [events, filter, query]);

  const reset = () => {
    setFilter("tout");
    setQuery("");
  };

  return (
    <section id="a-l-affiche" className="site-container py-24 sm:py-36">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <RevealLines lines={["À l'affiche"]} className="type-display text-[clamp(3rem,7vw,5.75rem)]" />
          <Reveal delay={0.1}>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-gris">
              Concerts, soirées, sport ou conférences : tout le mois de décembre, avec le prix d&apos;entrée.
            </p>
          </Reveal>
        </div>

        <Reveal delay={0.15} className="-mx-4 sm:mx-0">
          <LayoutGroup id="filters">
            <div
              role="group"
              aria-label="Filtrer par catégorie"
              className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 sm:flex-wrap sm:px-0 lg:justify-end"
            >
              {filters.map((f) => {
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(f.id)}
                    className={`relative shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors duration-300 ${
                      active ? "text-nuit" : "text-blanc/75 hover:text-blanc"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="filter-pill"
                        className="absolute inset-0 rounded-full bg-blanc"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      />
                    )}
                    {!active && <span className="absolute inset-0 rounded-full border border-ligne" />}
                    <span className="relative">{f.label}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </Reveal>
      </div>

      {query.trim() && (
        <div className="mt-8 flex items-center gap-3 text-gris">
          <p>
            Résultats pour <span className="text-blanc">« {query.trim()} »</span>
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="inline-flex items-center gap-1 rounded-full border border-ligne px-3 py-1 text-sm text-blanc hover:border-blanc/30"
          >
            <X className="size-3.5" aria-hidden />
            Effacer
          </button>
        </div>
      )}

      <motion.ul
        ref={gridRef}
        layout
        className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {list.map((ev, i) => (
            <motion.li
              key={ev.slug}
              layout
              initial={{ opacity: 0, y: 48 }}
              animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 48 }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.25 } }}
              transition={{
                duration: 0.85,
                ease: EASE,
                delay: inView ? (i % 3) * 0.08 + Math.floor(i / 3) * 0.05 : 0,
                layout: { duration: 0.6, ease: EASE },
              }}
            >
              <EventCard ev={ev} />
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>

      {list.length === 0 && (
        <div className="mt-6 rounded-[22px] border border-dashed border-ligne px-6 py-14 text-center">
          <p className="text-lg font-semibold">Aucun événement ne correspond pour l&apos;instant.</p>
          <p className="mx-auto mt-2 max-w-md text-gris">
            Essaie un autre mot ou une autre catégorie. De nouveaux événements arrivent chaque semaine.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 rounded-full bg-blanc px-5 py-2.5 text-sm font-semibold text-nuit"
          >
            Voir tous les événements
          </button>
        </div>
      )}
    </section>
  );
}
