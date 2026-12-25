"use client";

import { ArrowUpRight } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion, useMotionValue, useSpring } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { categoryLabels, type EventItem } from "@/data/events";
import { dayKey, dayNumber, longDate, parts, price, time, weekdayShort } from "@/lib/format";
import { site } from "@/lib/site";
import { useEventFilter, type DayFilter } from "./event-filter";
import { EASE } from "./providers";
import { Reveal, RevealLines } from "./reveal";

// Souris disponible ? (l'aperçu qui suit le curseur n'a pas de sens au doigt)
const HOVER_QUERY = "(hover: hover) and (pointer: fine)";
function subscribeHover(cb: () => void) {
  const mq = window.matchMedia(HOVER_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const getHover = () => window.matchMedia(HOVER_QUERY).matches;

/** Les jours de la fenêtre « cette semaine » : de la date de référence au dimanche suivant */
function windowDays(from: string, count = 9) {
  const out: string[] = [];
  const start = Date.parse(`${from}T00:00:00Z`);
  for (let i = 0; i < count; i++) out.push(new Date(start + i * 86_400_000).toISOString().slice(0, 10));
  return out;
}

function dayTitle(key: string, days: string[]) {
  if (key === site.today) return "Ce soir";
  if (key === days[1]) return "Demain";
  const d = longDate(`${key}T00:00`);
  return d.charAt(0).toUpperCase() + d.slice(1);
}

const isWeekend = (key: string) => [0, 6].includes(parts(`${key}T00:00`).weekday);

export function Agenda({ week }: { week: EventItem[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const [hovered, setHovered] = useState<EventItem | null>(null);
  const canHover = useSyncExternalStore(subscribeHover, getHover, () => false);
  const { day, setDay } = useEventFilter();

  // Aperçu de l'affiche qui suit le curseur (souris uniquement)
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 28, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 260, damping: 28, mass: 0.6 });
  const onMove = (e: React.MouseEvent) => {
    const rect = sectionRef.current?.getBoundingClientRect();
    if (!rect) return;
    x.set(e.clientX - rect.left);
    y.set(e.clientY - rect.top);
  };

  const days = windowDays(site.today);
  // Le premier week-end de la fenêtre (samedi + dimanche)
  const firstWeekend = days.filter(isWeekend).slice(0, 2);
  const countOn = (key: string) => week.filter((e) => dayKey(e.start) === key).length;

  const visible = week.filter((e) => {
    const key = dayKey(e.start);
    if (day === "tout") return true;
    if (day === "week-end") return firstWeekend.includes(key);
    return key === day;
  });
  const groups = Object.entries(
    visible.reduce<Record<string, EventItem[]>>((acc, e) => {
      (acc[dayKey(e.start)] ??= []).push(e);
      return acc;
    }, {}),
  );

  const chips: { id: DayFilter; top: string; main: string; count: number }[] = [
    { id: "tout", top: "Toute", main: "la semaine", count: week.length },
    { id: "week-end", top: "Ce", main: "week-end", count: week.filter((e) => firstWeekend.includes(dayKey(e.start))).length },
    ...days.map((d) => ({
      id: d,
      top: d === site.today ? "Ce soir" : weekdayShort(`${d}T00:00`),
      main: dayNumber(`${d}T00:00`),
      count: countOn(d),
    })),
  ];

  return (
    <section ref={sectionRef} id="cette-semaine" onMouseMove={canHover ? onMove : undefined} className="relative pt-24 pb-16 sm:pt-36 sm:pb-24">
      <div className="site-container grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <RevealLines lines={["Cette semaine", "à Lomé"]} className="type-display text-[clamp(3rem,7vw,5.75rem)]" />
          <Reveal delay={0.15}>
            <p className="mt-6 max-w-sm text-lg leading-relaxed text-gris">
              Choisis ton soir. Le prix affiché est celui que tu paies, et tu vois tout de suite s&apos;il reste de la place.
            </p>
          </Reveal>
        </div>

        {/* min-w-0 : la barre des jours défile dans la colonne au lieu de l'élargir */}
        <div className="min-w-0">
          {/* Barre des jours : un geste pour filtrer la liste */}
          <Reveal delay={0.05} className="-mx-4 sm:mx-0">
            <LayoutGroup id="agenda-days">
              <div role="group" aria-label="Choisir un jour" className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2 sm:px-0">
                {chips.map((c) => {
                  const active = day === c.id;
                  const empty = c.count === 0;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={active}
                      disabled={empty && !active}
                      onClick={() => setDay(c.id)}
                      className={`relative flex min-w-[4.5rem] shrink-0 flex-col items-center rounded-2xl px-3 py-2.5 transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-35 ${
                        active ? "text-nuit" : "text-blanc/80 hover:text-blanc"
                      }`}
                    >
                      {active && (
                        <motion.span layoutId="agenda-day-pill" className="absolute inset-0 rounded-2xl bg-blanc" transition={{ type: "spring", stiffness: 420, damping: 34 }} />
                      )}
                      {!active && <span className="absolute inset-0 rounded-2xl border border-ligne" />}
                      <span className={`relative text-xs ${active ? "text-nuit/70" : c.id === site.today ? "text-cyan" : "text-gris"}`}>{c.top}</span>
                      <span className={`relative ${/^\d+$/.test(c.main) ? "type-display text-2xl leading-tight" : "text-sm font-semibold leading-tight"}`}>{c.main}</span>
                      {/* Un point par sortie (3 max) */}
                      <span className="relative mt-1 flex h-1.5 gap-0.5" aria-label={`${c.count} sortie${c.count > 1 ? "s" : ""}`}>
                        {Array.from({ length: Math.min(3, c.count) }).map((_, i) => (
                          <span key={i} className={`size-1.5 rounded-full ${active ? "bg-violet-fort" : "bg-violet"}`} />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>
          </Reveal>

          <div className="mt-8 space-y-10">
            <AnimatePresence mode="popLayout" initial={false}>
              {groups.map(([key, list]) => (
                <motion.div
                  key={key}
                  layout
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12, transition: { duration: 0.2 } }}
                  transition={{ duration: 0.5, ease: EASE }}
                >
                  <h3 className="flex items-center gap-3 border-b border-ligne pb-3 text-sm font-medium text-gris">
                    {key === site.today && <span className="size-2 animate-pulse rounded-full bg-cyan" aria-hidden />}
                    <span className={key === site.today ? "text-cyan" : undefined}>{dayTitle(key, days)}</span>
                  </h3>
                  <ul>
                    {list.map((ev) => (
                      <li key={ev.slug}>
                        <Link
                          href={`/evenement/${ev.slug}`}
                          transitionTypes={["nav-forward"]}
                          onMouseEnter={() => canHover && setHovered(ev)}
                          onMouseLeave={() => setHovered(null)}
                          className="group grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-ligne py-5 transition-colors duration-300 active:bg-surface/50 sm:grid-cols-[5.5rem_minmax(0,1fr)_auto_auto] sm:gap-6"
                        >
                          {/* Vignette visible seulement sans souris (mobile) */}
                          <span className="relative size-14 overflow-hidden rounded-xl sm:hidden">
                            <Image src={ev.image} alt="" fill sizes="56px" className="object-cover" />
                          </span>
                          <span className="type-display hidden text-4xl text-blanc/90 transition-colors duration-300 group-hover:text-violet sm:block">
                            {time(ev.start)}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-lg font-semibold leading-snug transition-transform duration-500 ease-sortie group-hover:translate-x-1 sm:text-xl">
                              {ev.title}
                            </span>
                            <span className="mt-1 block text-sm text-gris">
                              <span className="sm:hidden">{time(ev.start)}, </span>
                              {ev.venue}, {categoryLabels[ev.category].toLowerCase()}
                            </span>
                            {ev.stock === "few" && <span className="mt-1 block text-xs font-semibold text-cyan">Plus que {ev.left} places</span>}
                          </span>
                          <span
                            className={`text-right text-sm font-medium whitespace-nowrap ${
                              ev.stock === "soldout" ? "text-gris" : ev.priceFrom === 0 ? "text-cyan" : "text-blanc"
                            }`}
                          >
                            {ev.stock === "soldout" ? "Complet" : ev.priceFrom === 0 ? "Gratuit" : price(ev.priceFrom)}
                          </span>
                          <span className="hidden size-10 place-items-center rounded-full border border-ligne transition-[background-color,border-color,transform] duration-500 ease-sortie group-hover:rotate-45 group-hover:border-violet group-hover:bg-violet sm:grid">
                            <ArrowUpRight className="size-4" aria-hidden />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ))}
            </AnimatePresence>
            {groups.length === 0 && (
              <p className="rounded-[22px] border border-dashed border-ligne p-8 text-center text-gris">
                Rien de prévu ce jour-là pour l&apos;instant.{" "}
                <button type="button" onClick={() => setDay("tout")} className="text-blanc underline underline-offset-4">
                  Voir toute la semaine
                </button>
              </p>
            )}
          </div>
        </div>
      </div>

      {canHover && (
        <motion.div aria-hidden className="pointer-events-none absolute left-0 top-0 z-20 hidden lg:block" style={{ x: sx, y: sy }}>
          <AnimatePresence>
            {hovered && (
              <motion.div
                key={hovered.slug}
                className="absolute -left-28 -top-80 h-64 w-48 overflow-hidden rounded-2xl shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)]"
                initial={{ opacity: 0, scale: 0.85, rotate: -6 }}
                animate={{ opacity: 1, scale: 1, rotate: -3 }}
                exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                transition={{ duration: 0.45 }}
              >
                <Image src={hovered.image} alt="" fill sizes="192px" className="object-cover" />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </section>
  );
}
