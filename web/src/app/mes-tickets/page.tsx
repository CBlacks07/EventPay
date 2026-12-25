import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";
import { TicketCard } from "@/components/ticket-card";
import { group, longDate, time } from "@/lib/format";
import { site } from "@/lib/site";
import { readDeviceOrders } from "@/server/device-orders";
import { getEventTitles } from "@/server/catalog";
import { ordersForDevice } from "@/server/orders";
import { PageTransition } from "@/components/page-transition";

export const metadata: Metadata = {
  title: `Mes tickets : ${site.name}`,
  robots: { index: false },
};

export default function Page() {
  return (
    <>
      <Nav />
      <PageTransition>
        <div>
          <main className="site-container min-h-[70svh] pt-32 pb-24 sm:pt-40">
            <h1 className="type-display text-[clamp(3rem,8vw,6rem)]">Mes tickets</h1>
            {/* Lit le cookie de l'appareil : contenu propre à chaque visiteur */}
            <Suspense fallback={<div className="mt-12 h-80 animate-pulse rounded-[28px] bg-surface" />}>
              <TicketList />
            </Suspense>
          </main>
          <Footer />
        </div>
      </PageTransition>
    </>
  );
}

async function TicketList() {
  // Contenu propre à chaque visiteur : calculé à chaque requête, jamais pré-rendu
  await connection();
  const orders = await ordersForDevice(await readDeviceOrders());
  const titles = await getEventTitles([...new Set(orders.map((o) => o.eventSlug))]);

  if (orders.length === 0) {
    return (
      <div className="mt-12 max-w-lg rounded-[28px] border border-dashed border-ligne p-8">
        <p className="text-xl font-semibold">Pas encore de ticket sur ce téléphone</p>
        <p className="mt-2 text-gris">
          Les tickets achetés depuis cet appareil s&apos;affichent ici. La connexion par SMS pour les retrouver sur un autre téléphone
          arrive bientôt.
        </p>
        <Link href="/#a-l-affiche" className="mt-6 inline-flex rounded-full bg-blanc px-6 py-3.5 font-semibold text-nuit">
          Trouver une sortie
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-12 space-y-16">
      {orders.map((o) => {
        const ev = titles.get(o.eventSlug);
        if (!ev) return null;
        return (
          <section key={o.ref}>
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ligne pb-5">
              <div>
                <Link href={`/evenement/${ev.slug}`} className="text-2xl font-semibold hover:text-violet">
                  {ev.title}
                </Link>
                <p className="mt-1 text-gris">
                  {longDate(ev.start)} à {time(ev.start)}, {ev.venue}, {ev.city}
                </p>
              </div>
              <p className="text-sm text-gris">
                Commande {o.ref}, {o.total === 0 ? "gratuite" : `${group(o.total)} FCFA`}
              </p>
            </div>
            <ul className="no-scrollbar -mx-4 mt-6 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
              {o.tickets.map((t, i) => (
                <li key={t.code} className="w-[17.5rem] shrink-0 snap-start">
                  <TicketCard
                    ticket={t}
                    title={ev.title}
                    when={`${longDate(ev.start)}, ${time(ev.start)}`}
                    place={`${ev.venue}, ${ev.city}`}
                    index={i}
                    count={o.tickets.length}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
