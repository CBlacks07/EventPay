"use client";

import { ArrowLeft, CalendarDays, CalendarPlus, MapPin } from "lucide-react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useSyncExternalStore, ViewTransition } from "react";
import { categoryLabels, type EventItem } from "@/data/events";
import { longDate, time } from "@/lib/format";
import { site } from "@/lib/site";
import { StockBadge } from "../event-card";
import { posterName } from "../page-transition";
import { EASE } from "../providers";

const noop = () => () => {};

/** « Ce soir », « Demain », « Dans 6 jours » : calculé dans le navigateur uniquement */
function useCountdown(start: string) {
  return useSyncExternalStore(
    noop,
    () => {
      const [d] = start.split("T");
      const today = new Date().toISOString().slice(0, 10);
      const days = Math.round((Date.parse(d) - Date.parse(today)) / 86_400_000);
      if (days < 0) return null;
      if (days === 0) return "C'est ce soir";
      if (days === 1) return "C'est demain";
      return `Dans ${days} jours`;
    },
    () => null,
  );
}

/** Fichier .ics : s'ouvre dans l'agenda du téléphone ou de l'ordinateur */
function downloadIcs(ev: EventItem) {
  const fmt = (iso: string) => iso.replace(/[-:]/g, "").slice(0, 13) + "00Z"; // Lomé = UTC
  const startIso = `${ev.start}:00`;
  const end = new Date(Date.parse(`${ev.start}:00Z`) + 3 * 3600_000).toISOString().slice(0, 16);
  const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`);
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${site.name}//FR`,
    "BEGIN:VEVENT",
    `UID:${ev.slug}@${site.name.toLowerCase()}`,
    `DTSTAMP:${fmt(new Date().toISOString())}`,
    `DTSTART:${fmt(startIso)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(ev.title)}`,
    `LOCATION:${esc(`${ev.venue}, ${ev.city}, Togo`)}`,
    `URL:${window.location.href}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `${ev.slug}.ics` });
  a.click();
  URL.revokeObjectURL(url);
}

export function EventHero({ ev }: { ev: EventItem }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const countdown = useCountdown(ev.start);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "25%"]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -60]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  const date = longDate(ev.start);
  const words = ev.title.split(" ");

  return (
    <section ref={ref} className="relative isolate flex min-h-[64svh] items-end overflow-hidden pt-28 pb-10 sm:pb-14">
      <motion.div style={{ y: imgY }} className="absolute inset-0 -z-20">
        {/* Même nom que l'affiche de la carte : elle s'agrandit jusqu'ici */}
        <ViewTransition name={posterName(ev.slug)} share="morph" default="none">
          <motion.div
            className="absolute inset-0"
            initial={{ scale: 1.06 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.6, ease: EASE }}
          >
            <Image src={ev.image} alt="" fill preload sizes="100vw" className="object-cover" />
          </motion.div>
        </ViewTransition>
      </motion.div>
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-nuit via-nuit/55 to-nuit/30" />
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-nuit/70 to-transparent" />

      <motion.div style={{ y: textY, opacity: textOpacity }} className="site-container">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }}>
          <Link
            href="/#a-l-affiche"
            transitionTypes={["nav-back"]}
            className="group inline-flex items-center gap-2 rounded-full border border-ligne bg-nuit/50 px-4 py-2 text-sm text-blanc/85 backdrop-blur transition-colors hover:text-blanc"
          >
            <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5" aria-hidden />
            Tous les événements
          </Link>
        </motion.div>

        <motion.div
          className="mt-8 flex flex-wrap items-center gap-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.3 }}
        >
          <span className="rounded-full bg-violet/25 px-3 py-1 text-sm font-medium text-blanc backdrop-blur">{categoryLabels[ev.category]}</span>
          {countdown && (
            <span className="inline-flex items-center gap-2 rounded-full bg-nuit/60 px-3 py-1 text-sm font-medium text-blanc backdrop-blur">
              <span className="size-1.5 rounded-full bg-cyan" aria-hidden />
              {countdown}
            </span>
          )}
          <StockBadge ev={ev} className="text-sm" />
        </motion.div>

        {/* Le titre arrive mot par mot */}
        <h1 className="type-display mt-4 max-w-5xl text-[clamp(3rem,min(11vw,17svh),8.5rem)]">
          {words.map((w, i) => (
            <span key={i} className="inline-block overflow-hidden pb-[0.1em] -mb-[0.1em] align-bottom">
              <motion.span
                className="inline-block"
                initial={{ y: "108%" }}
                animate={{ y: "0%" }}
                transition={{ duration: 1, ease: EASE, delay: 0.3 + i * 0.06 }}
              >
                {w}
                {i < words.length - 1 ? "\u00A0" : ""}
              </motion.span>
            </span>
          ))}
        </h1>

        <motion.div
          className="mt-6 flex flex-col gap-3 text-lg text-blanc/85 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-8"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.7 }}
        >
          <p className="flex items-center gap-2">
            <CalendarDays className="size-5 text-violet" aria-hidden />
            {date.charAt(0).toUpperCase() + date.slice(1)}, {time(ev.start)}
          </p>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${ev.venue}, ${ev.city}, Togo`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 underline-offset-4 hover:underline"
          >
            <MapPin className="size-5 text-violet" aria-hidden />
            {ev.venue}, {ev.city}
          </a>
          <button
            type="button"
            onClick={() => downloadIcs(ev)}
            className="inline-flex w-fit items-center gap-2 rounded-full border border-ligne bg-nuit/40 px-4 py-2 text-sm font-semibold backdrop-blur transition-colors hover:border-blanc/30 active:scale-[0.98]"
          >
            <CalendarPlus className="size-4" aria-hidden />
            Ajouter à mon agenda
          </button>
        </motion.div>
      </motion.div>
    </section>
  );
}
