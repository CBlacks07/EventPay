import { Clock, CreditCard, MapPin, Navigation, QrCode, UserRound } from "lucide-react";
import type { EventDetails } from "@/data/event-details";
import type { EventItem } from "@/data/events";
import { doorsTime, time } from "@/lib/format";
import { EventCard } from "../event-card";
import { Reveal, RevealLines } from "../reveal";
import { EventHero } from "./event-hero";
import { TicketPicker } from "./ticket-picker";

export function EventPage({ ev, details, related }: { ev: EventItem; details: EventDetails; related: EventItem[] }) {
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${ev.venue}, ${ev.city}, Togo`)}`;

  const infos = [
    { icon: Clock, label: "Ouverture des portes", value: `${doorsTime(ev.start)}, début à ${time(ev.start)}` },
    { icon: QrCode, label: "Ton ticket", value: "Un QR code à montrer à l'entrée, sur ton téléphone ou imprimé" },
    { icon: CreditCard, label: "Paiement", value: "Flooz, Mixx by Yas ou carte bancaire" },
    ...(details.adultsOnly ? [{ icon: UserRound, label: "Âge", value: "Réservé aux 18 ans et plus" }] : []),
  ];

  return (
    <main>
        <EventHero ev={ev} />

        <div className="site-container grid gap-14 pt-10 pb-20 sm:pt-14 sm:pb-24 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-20">
          <div className="space-y-16 sm:space-y-20">
            <section>
              <RevealLines lines={["C'est quoi ?"]} className="type-display text-4xl sm:text-5xl" />
              <Reveal delay={0.1}>
                <p className="mt-6 max-w-2xl text-xl leading-relaxed text-blanc/85">{details.about}</p>
              </Reveal>
            </section>

            {details.program.length > 0 && (
              <section>
                <RevealLines lines={["Au programme"]} className="type-display text-4xl sm:text-5xl" />
                <ul className="mt-6 border-t border-ligne">
                  {details.program.map((p, i) => (
                    <li key={p}>
                      <Reveal delay={i * 0.06} y={16} className="border-b border-ligne py-5 text-lg">
                        {p}
                      </Reveal>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <RevealLines lines={["Bon à savoir"]} className="type-display text-4xl sm:text-5xl" />
              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                {infos.map(({ icon: Icon, label, value }, i) => (
                  <Reveal key={label} delay={i * 0.06} className="rounded-[22px] border border-ligne bg-surface p-5">
                    <Icon className="size-5 text-violet" aria-hidden />
                    <dt className="mt-4 text-sm text-gris">{label}</dt>
                    <dd className="mt-1 font-medium">{value}</dd>
                  </Reveal>
                ))}
              </dl>
            </section>

            <section>
              <RevealLines lines={["Le lieu"]} className="type-display text-4xl sm:text-5xl" />
              <Reveal delay={0.1}>
                <div className="mt-6 flex flex-col gap-5 rounded-[22px] border border-ligne bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-4">
                    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-violet/15 text-violet">
                      <MapPin className="size-5" aria-hidden />
                    </span>
                    <div>
                      <p className="text-lg font-semibold">{ev.venue}</p>
                      <p className="text-gris">{ev.city}, Togo</p>
                    </div>
                  </div>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-ligne px-5 py-3 text-sm font-semibold transition-colors hover:border-blanc/30"
                  >
                    <Navigation className="size-4" aria-hidden />
                    Voir l&apos;itinéraire
                  </a>
                </div>
              </Reveal>
            </section>

            <section>
              <RevealLines lines={["L'organisateur"]} className="type-display text-4xl sm:text-5xl" />
              <Reveal delay={0.1}>
                <div className="mt-6 flex items-center gap-4">
                  <span className="type-display grid size-14 shrink-0 place-items-center rounded-full bg-blanc text-2xl text-nuit">
                    {details.organizer.charAt(0)}
                  </span>
                  <div>
                    <p className="text-lg font-semibold">{details.organizer}</p>
                    <p className="text-gris">
                      {details.organizerEvents} événement{details.organizerEvents > 1 ? "s" : ""} organisé
                      {details.organizerEvents > 1 ? "s" : ""} sur la plateforme
                    </p>
                  </div>
                </div>
              </Reveal>
            </section>
          </div>

          {/* Sur un écran peu haut, la colonne défile seule pour garder le bouton accessible */}
          <aside
            data-lenis-prevent
            className="no-scrollbar lg:sticky lg:top-24 lg:max-h-[calc(100svh-7rem)] lg:self-start lg:overflow-y-auto lg:rounded-[28px]"
          >
            {/* Pas de <Reveal> ici : une transformation casserait la barre fixe mobile */}
            <TicketPicker tiers={details.tiers} title={ev.title} slug={ev.slug} />
          </aside>
        </div>

        <section className="site-container border-t border-ligne py-20 sm:py-28">
          <RevealLines lines={["Tu aimeras aussi"]} className="type-display text-4xl sm:text-6xl" />
          <ul className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r, i) => (
              <li key={r.slug}>
                <Reveal delay={i * 0.08} y={40}>
                  <EventCard ev={r} />
                </Reveal>
              </li>
            ))}
          </ul>
        </section>
    </main>
  );
}
