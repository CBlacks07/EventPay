"use client";

import { CornerDownLeft, LoaderCircle, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { categoryLabels, type EventItem } from "@/data/events";
import { dayNumber, monthShort, price, time, weekdayShort } from "@/lib/format";
import { todayKey } from "@/lib/site";
import { EASE, getLenis } from "./providers";

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

let cache: EventItem[] | null = null;
const noop = () => () => {};

/**
 * Recherche instantanée, disponible depuis le menu sur toutes les pages
 * (bouton, ou Ctrl+K / ⌘K). Les accents et majuscules sont ignorés.
 */
export function SearchPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [events, setEvents] = useState<EventItem[] | null>(cache);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  // Vrai seulement dans le navigateur (le portail n'existe pas côté serveur)
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

  // Raccourci clavier global
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Chargement du catalogue à la première ouverture ; défilement de la page bloqué
  useEffect(() => {
    if (!open) return;
    getLenis()?.stop();
    document.documentElement.style.overflow = "hidden";
    if (!cache)
      fetch("/api/evenements")
        .then((r) => r.json())
        .then((list: EventItem[]) => {
          const today = todayKey();
          cache = list.filter((e) => e.start >= today);
          setEvents(cache);
        })
        .catch(() => setEvents([]));
    return () => {
      getLenis()?.start();
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const results = useMemo(() => {
    const list = events ?? [];
    const words = normalize(q).split(/\s+/).filter(Boolean);
    if (!words.length) return list.slice(0, 6);
    return list
      .filter((e) => {
        const hay = normalize([e.title, e.venue, e.city, categoryLabels[e.category], e.priceFrom === 0 ? "gratuit" : ""].join(" "));
        return words.every((w) => hay.includes(w));
      })
      .slice(0, 8);
  }, [events, q]);

  const close = () => {
    setOpen(false);
    setQ("");
    setActive(0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      listRef.current?.querySelectorAll<HTMLAnchorElement>("a")[active]?.click();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Rechercher un événement"
        className="group flex size-11 items-center justify-center gap-3 rounded-full border border-ligne bg-nuit/40 text-sm text-blanc/70 backdrop-blur transition-colors hover:border-blanc/30 hover:text-blanc lg:w-auto lg:justify-start lg:px-4"
      >
        <Search className="size-4" aria-hidden />
        <span className="hidden lg:inline">Rechercher</span>
        <kbd className="hidden rounded-md border border-ligne px-1.5 py-0.5 font-sans text-[11px] text-gris lg:inline">Ctrl K</kbd>
      </button>

      {/* Attachée au document : le menu qui la contient est déplacé à l'écran */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                className="fixed inset-0 z-[70] flex items-start justify-center bg-nuit/70 px-4 pt-[12vh] backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                onMouseDown={(e) => e.target === e.currentTarget && close()}
                role="dialog"
                aria-modal="true"
                aria-label="Rechercher un événement"
              >
                <motion.div
                  className="w-full max-w-xl overflow-hidden rounded-[26px] border border-ligne bg-surface shadow-[0_40px_120px_-30px_rgb(0_0_0/0.9)]"
                  initial={{ opacity: 0, y: -16, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.15 } }}
                  transition={{ duration: 0.35, ease: EASE }}
                >
                  <div className="flex items-center gap-3 border-b border-ligne px-5">
                    <Search className="size-5 shrink-0 text-gris" aria-hidden />
                    <input
                      autoFocus
                      value={q}
                      onChange={(e) => {
                        setQ(e.target.value);
                        setActive(0);
                      }}
                      onKeyDown={onKeyDown}
                      placeholder="Un artiste, une soirée, un lieu, « gratuit »…"
                      aria-label="Rechercher"
                      aria-controls="search-results"
                      className="min-w-0 flex-1 bg-transparent py-5 text-lg text-blanc outline-none placeholder:text-gris/70"
                    />
                    <button
                      type="button"
                      onClick={close}
                      aria-label="Fermer"
                      className="grid size-9 place-items-center rounded-full text-gris hover:bg-surface-haute hover:text-blanc"
                    >
                      <X className="size-5" aria-hidden />
                    </button>
                  </div>

                  <div className="max-h-[55vh] overflow-y-auto p-2" data-lenis-prevent>
                    {!events ? (
                      <p className="flex items-center justify-center gap-2 py-10 text-gris">
                        <LoaderCircle className="size-5 animate-spin" aria-hidden />
                        Chargement…
                      </p>
                    ) : results.length === 0 ? (
                      <p className="px-4 py-10 text-center text-gris">
                        Rien ne correspond à « {q} ». Essaie un autre mot, comme « concert » ou « Kpalimé ».
                      </p>
                    ) : (
                      <>
                        {!q && <p className="px-3 pt-2 pb-1 text-xs text-gris">Les prochaines sorties</p>}
                        <ul id="search-results" ref={listRef} role="listbox">
                          {results.map((ev, i) => (
                            <li key={ev.slug} role="option" aria-selected={i === active}>
                              <Link
                                href={`/evenement/${ev.slug}`}
                                transitionTypes={["nav-forward"]}
                                onClick={close}
                                onMouseEnter={() => setActive(i)}
                                className={`flex items-center gap-4 rounded-2xl p-3 transition-colors ${i === active ? "bg-surface-haute" : ""}`}
                              >
                                <span className="relative size-14 shrink-0 overflow-hidden rounded-xl">
                                  <Image src={ev.image} alt="" fill sizes="56px" className="object-cover" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-semibold">{ev.title}</span>
                                  <span className="block truncate text-sm text-gris">
                                    {weekdayShort(ev.start)} {dayNumber(ev.start)} {monthShort(ev.start)}, {time(ev.start)}, {ev.venue},{" "}
                                    {ev.city}
                                  </span>
                                </span>
                                <span
                                  className={`shrink-0 text-sm font-medium ${ev.stock === "soldout" ? "text-gris" : ev.priceFrom === 0 ? "text-cyan" : ""}`}
                                >
                                  {ev.stock === "soldout" ? "Complet" : ev.priceFrom === 0 ? "Gratuit" : price(ev.priceFrom)}
                                </span>
                                {i === active && <CornerDownLeft className="hidden size-4 shrink-0 text-gris sm:block" aria-hidden />}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
