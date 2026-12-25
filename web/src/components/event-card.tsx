import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { categoryLabels, type EventItem } from "@/data/events";
import { dayNumber, monthShort, price, time, weekdayShort } from "@/lib/format";
import { posterName } from "./page-transition";

/** Pastille de disponibilité : l'urgence se voit avant même d'ouvrir l'événement */
export function StockBadge({ ev, className = "" }: { ev: EventItem; className?: string }) {
  if (ev.stock === "soldout")
    return <span className={`rounded-full bg-nuit/80 px-3 py-1 text-xs font-semibold text-blanc backdrop-blur ${className}`}>Complet</span>;
  if (ev.stock === "few")
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full bg-cyan px-3 py-1 text-xs font-semibold text-nuit ${className}`}>
        <span className="size-1.5 animate-pulse rounded-full bg-nuit" aria-hidden />
        Plus que {ev.left} place{(ev.left ?? 0) > 1 ? "s" : ""}
      </span>
    );
  return null;
}

/** Carte en forme de ticket : l'affiche en haut, le talon avec la date en bas */
export function EventCard({ ev }: { ev: EventItem }) {
  const soldout = ev.stock === "soldout";
  return (
    <Link
      href={`/evenement/${ev.slug}`}
      transitionTypes={["nav-forward"]}
      className="group block rounded-[22px] transition-transform duration-300 ease-sortie focus-visible:outline-offset-4 active:scale-[0.985]"
    >
      {/* L'affiche « s'envole » vers la page de l'événement */}
      <ViewTransition name={posterName(ev.slug)} share="morph" default="none">
        <div className="ticket-top relative aspect-[4/3] overflow-hidden rounded-t-[22px] bg-surface lg:aspect-[6/5]">
          <Image
            src={ev.image}
            alt=""
            fill
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
            className={`object-cover transition-[transform,filter] duration-[1100ms] ease-sortie group-hover:scale-[1.06] ${soldout ? "grayscale-[60%]" : ""}`}
          />
          <div className="absolute inset-0 bg-linear-to-t from-nuit/70 via-transparent to-nuit/20" />
          <span className="absolute left-4 top-4 rounded-full bg-nuit/65 px-3 py-1 text-xs font-medium backdrop-blur">
            {categoryLabels[ev.category]}
          </span>
          <StockBadge ev={ev} className="absolute right-4 top-4" />
          {/* Invitation discrète au survol */}
          <span className="absolute bottom-4 left-4 translate-y-2 text-sm font-semibold opacity-0 transition-all duration-500 ease-sortie group-hover:translate-y-0 group-hover:opacity-100">
            {soldout ? "Voir l'événement" : "Choisir mes places"}
          </span>
        </div>
      </ViewTransition>

      <div className="ticket-stub flex gap-5 rounded-b-[22px] bg-surface p-5 transition-colors duration-500 group-hover:bg-surface-haute">
        <div className="w-14 shrink-0 border-r border-ligne pr-5 text-center">
          <p className="text-xs text-gris">{weekdayShort(ev.start)}</p>
          <p className="type-display mt-1 text-[2.5rem] leading-none transition-colors duration-500 group-hover:text-violet">
            {dayNumber(ev.start)}
          </p>
          <p className="mt-1 text-xs text-gris">{monthShort(ev.start)}</p>
        </div>
        <div className="min-w-0 self-center">
          <h3 className="text-lg font-semibold leading-snug">{ev.title}</h3>
          <p className="mt-1 truncate text-sm text-gris">
            {ev.venue}, {ev.city}, {time(ev.start)}
          </p>
          <p className="mt-3 text-sm">
            {soldout ? (
              <span className="font-semibold text-gris">Complet</span>
            ) : ev.priceFrom === 0 ? (
              <span className="font-semibold text-cyan">Entrée gratuite</span>
            ) : (
              <>
                Dès <span className="font-semibold">{price(ev.priceFrom)}</span>
              </>
            )}
          </p>
        </div>
      </div>
    </Link>
  );
}
