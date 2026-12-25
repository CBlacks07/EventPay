import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventPage } from "@/components/event/event-page";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";
import { longDate, price, time } from "@/lib/format";
import { site } from "@/lib/site";
import { getPublicEvent, getRelated, listPublishedEvents } from "@/server/catalog";
import { PageTransition } from "@/components/page-transition";

// Les événements connus au moment du build sont pré-générés ;
// ceux créés ensuite par les organisateurs sont générés à la première visite.
export async function generateStaticParams() {
  const list = await listPublishedEvents();
  return list.length ? list.map((e) => ({ slug: e.slug })) : [{ slug: "__aucun__" }];
}

export async function generateMetadata({ params }: PageProps<"/evenement/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = await getPublicEvent(slug);
  if (!found) return {};
  const { ev } = found;
  // C'est ce texte qui s'affiche dans l'aperçu WhatsApp
  const description = `${longDate(ev.start)} à ${time(ev.start)}, ${ev.venue}, ${ev.city}. ${
    ev.priceFrom === 0 ? "Entrée gratuite." : `Dès ${price(ev.priceFrom)}.`
  }`;
  return {
    title: `${ev.title} : ${site.name}`,
    description,
    openGraph: { title: ev.title, description, images: [ev.image] },
  };
}

// La partie commune (menu, pied de page) s'affiche tout de suite ;
// le contenu propre à l'événement arrive dans le bloc Suspense.
export default function Page({ params }: PageProps<"/evenement/[slug]">) {
  return (
    <>
      <Nav />
      <PageTransition>
        <div>
          <Suspense fallback={<EventSkeleton />}>
            <EventContent params={params} />
          </Suspense>
          <Footer />
        </div>
      </PageTransition>
    </>
  );
}

async function EventContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const found = await getPublicEvent(slug);
  if (!found) notFound();
  return <EventPage ev={found.ev} details={found.details} related={await getRelated(found.ev)} />;
}

function EventSkeleton() {
  return (
    <main aria-busy="true">
      <div className="min-h-[78svh] animate-pulse bg-surface" />
      <div className="site-container grid gap-14 py-16 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="h-64 animate-pulse rounded-[22px] bg-surface" />
        <div className="h-96 animate-pulse rounded-[28px] bg-surface" />
      </div>
    </main>
  );
}
