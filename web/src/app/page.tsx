import { Agenda } from "@/components/agenda";
import { EventFilterProvider } from "@/components/event-filter";
import { EventsSection } from "@/components/events-section";
import { Featured } from "@/components/featured";
import { Footer } from "@/components/footer";
import { Hero } from "@/components/hero";
import { HowItWorks } from "@/components/how-it-works";
import { Nav } from "@/components/nav";
import { Organizers } from "@/components/organizers";
import { featured } from "@/data/events";
import { site } from "@/lib/site";
import { getPublicEvent, listPublishedEvents } from "@/server/catalog";
import { PageTransition } from "@/components/page-transition";

// Données lues en base et mises en cache : la page reste statique,
// et se met à jour dès qu'un organisateur publie ou modifie un événement.
export default async function Home() {
  const all = await listPublishedEvents();
  const upcoming = all.filter((e) => e.start >= site.today);
  // Fenêtre « cette semaine » de la maquette : du 28 novembre au 6 décembre
  const week = upcoming.filter((e) => e.start < "2026-12-07");
  const festival = await getPublicEvent(featured.slug);

  return (
    <EventFilterProvider>
      <Nav />
      <PageTransition>
        <div>
          <main>
            {/* « On va où ce soir ? » → la réponse tout de suite, puis on élargit */}
            <Hero next={upcoming.slice(0, 4)} />
            <Agenda week={week} />
            {festival && <Featured tiers={festival.details.tiers} />}
            <EventsSection events={upcoming} />
            <HowItWorks />
            <Organizers />
          </main>
          <Footer />
        </div>
      </PageTransition>
    </EventFilterProvider>
  );
}
