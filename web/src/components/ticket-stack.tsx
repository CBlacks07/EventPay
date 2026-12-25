"use client";

import { MapPin } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { EventItem } from "@/data/events";
import { dayNumber, monthShort, price, time, weekdayShort } from "@/lib/format";
import { StockBadge } from "./event-card";
import { useEventFilter } from "./event-filter";
import { EASE } from "./providers";

const ROTATE_EVERY = 5200;

function when(ev: EventItem, today: string) {
  const day = ev.start.slice(0, 10);
  if (day === today) return `Ce soir, ${time(ev.start)}`;
  return `${weekdayShort(ev.start)} ${dayNumber(ev.start)} ${monthShort(ev.start)}, ${time(ev.start)}`;
}

/**
 * Les prochains événements, empilés comme des tickets sur une table.
 * Ils défilent tout seuls (pause au survol), et la pile s'incline vers la souris.
 */
export function TicketStack({ events }: { events: EventItem[] }) {
  const reduce = useReducedMotion();
  const { today } = useEventFilter();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  // Inclinaison 3D qui suit la souris, amortie par un ressort
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], reduce ? [0, 0] : [-9, 9]), { stiffness: 150, damping: 18 });
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], reduce ? [0, 0] : [7, -7]), { stiffness: 150, damping: 18 });

  useEffect(() => {
    if (paused || reduce || events.length < 2) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % events.length), ROTATE_EVERY);
    return () => window.clearInterval(t);
  }, [paused, reduce, events.length]);

  if (!events.length) return null;
  const order = events.map((_, k) => events[(index + k) % events.length]);

  return (
    <div
      className="relative w-[19rem] [perspective:1200px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        setPaused(false);
        mx.set(0);
        my.set(0);
      }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
    >
      <p className="mb-4 text-sm font-medium text-blanc/70">Prochainement</p>

      <motion.div style={{ rotateX, rotateY, transformStyle: "preserve-3d" }} className="relative h-[21.5rem]">
        <AnimatePresence initial={false}>
          {order
            .slice(0, 3)
            .reverse()
            .map((ev) => {
              const depth = order.indexOf(ev); // 0 = devant
              return (
                <motion.div
                  key={ev.slug}
                  className="absolute inset-x-0 top-0"
                  style={{ zIndex: 10 - depth }}
                  initial={{ opacity: 0, y: 30, z: -180, scale: 0.9, rotate: 6 }}
                  // En 3D, c'est la profondeur (z) qui décide qui passe devant
                  animate={{
                    opacity: depth === 0 ? 1 : 0.7 - depth * 0.2,
                    y: depth * -16,
                    z: depth * -60,
                    scale: 1 - depth * 0.04,
                    rotate: depth === 0 ? -3 : -3 + depth * 4,
                  }}
                  exit={{ opacity: 0, x: -120, rotate: -14, transition: { duration: 0.5, ease: EASE } }}
                  transition={{ duration: 0.7, ease: EASE }}
                >
                  <Link
                    href={`/evenement/${ev.slug}`}
                    transitionTypes={["nav-forward"]}
                    tabIndex={depth === 0 ? 0 : -1}
                    aria-hidden={depth !== 0}
                    className={`block ${depth === 0 ? "" : "pointer-events-none"}`}
                  >
                    <div className="ticket-top relative h-44 overflow-hidden rounded-t-[22px] bg-surface">
                      <Image src={ev.image} alt="" fill sizes="304px" className="object-cover" />
                      <div className="absolute inset-0 bg-linear-to-t from-nuit/75 to-transparent" />
                      <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-nuit/70 px-3 py-1 text-xs font-medium backdrop-blur">
                        <span className="size-1.5 animate-pulse rounded-full bg-cyan" aria-hidden />
                        {when(ev, today)}
                      </span>
                      <StockBadge ev={ev} className="absolute right-3 bottom-3" />
                    </div>
                    <div className="ticket-stub rounded-b-[22px] bg-surface p-5">
                      <p className="text-lg font-semibold leading-snug">{ev.title}</p>
                      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-gris">
                        <MapPin className="size-4 shrink-0" aria-hidden />
                        <span className="truncate">
                          {ev.venue}, {ev.city}
                        </span>
                      </p>
                      <p className="mt-4 flex items-center justify-between text-sm">
                        <span>{ev.priceFrom === 0 ? <span className="font-semibold text-cyan">Gratuit</span> : <>Dès <span className="font-semibold">{price(ev.priceFrom)}</span></>}</span>
                        <span className="font-semibold text-violet">Voir</span>
                      </p>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
        </AnimatePresence>
      </motion.div>

      {/* Points de navigation : la barre du point actif se remplit pendant l'attente */}
      {events.length > 1 && (
        <div className="mt-2 flex items-center gap-2" role="tablist" aria-label="Événements suivants">
          {events.map((ev, k) => (
            <button
              key={ev.slug}
              type="button"
              role="tab"
              aria-selected={k === index}
              aria-label={ev.title}
              onClick={() => setIndex(k)}
              className={`relative h-1.5 overflow-hidden rounded-full bg-blanc/20 transition-[width] duration-500 ${k === index ? "w-10" : "w-4 hover:bg-blanc/40"}`}
            >
              {k === index && !paused && !reduce && (
                <motion.span
                  key={index}
                  className="absolute inset-y-0 left-0 bg-blanc"
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: ROTATE_EVERY / 1000, ease: "linear" }}
                />
              )}
              {k === index && (paused || reduce) && <span className="absolute inset-0 bg-blanc" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
