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
import { getHomeData, getPublicEvent } from "@/server/catalog";
import { PageTransition } from "@/components/page-transition";

// Données lues en base et mises en cache : la page reste statique,
// et se met à jour dès qu'un organisateur publie ou modifie un événement.
export default async function Home() {
  const { today, upcoming, week } = await getHomeData();
  const festival = await getPublicEvent(featured.slug);
  const showFestival = festival && festival.ev.start >= today;

  return (
    <EventFilterProvider today={today}>
      <Nav />
      <PageTransition>
        <div>
          <main>
            {/* « On va où ce soir ? » → la réponse tout de suite, puis on élargit */}
            <Hero next={upcoming.slice(0, 4)} />
            {week.length > 0 && <Agenda week={week} />}
            {showFestival && <Featured tiers={festival.details.tiers} />}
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
