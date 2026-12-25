// Données de démonstration : événements fictifs, pour la maquette uniquement.

export type Category = "concerts" | "soirees" | "festivals" | "sport" | "humour" | "conferences";
export type Filter = "tout" | Category | "gratuit";

export type EventItem = {
  slug: string;
  title: string;
  category: Category;
  venue: string;
  city: string;
  /** Heure locale de Lomé (GMT) */
  start: string;
  priceFrom: number;
  image: string;
  popular?: boolean;
  /** Disponibilité : presque complet (few, avec le nombre de places) ou complet */
  stock?: "few" | "soldout";
  left?: number;
};

export const categoryLabels: Record<Category, string> = {
  concerts: "Concert",
  soirees: "Soirée",
  festivals: "Festival",
  sport: "Sport",
  humour: "Humour",
  conferences: "Conférence",
};

export const filters: { id: Filter; label: string }[] = [
  { id: "tout", label: "Tout" },
  { id: "concerts", label: "Concerts" },
  { id: "soirees", label: "Soirées" },
  { id: "festivals", label: "Festivals" },
  { id: "sport", label: "Sport" },
  { id: "humour", label: "Humour" },
  { id: "conferences", label: "Conférences" },
  { id: "gratuit", label: "Gratuit" },
];

export const events: EventItem[] = [
  // Cette semaine
  { slug: "salsa-kizomba-le-ponton", title: "Salsa & kizomba au bord de l'eau", category: "soirees", venue: "Le Ponton", city: "Lomé", start: "2026-11-28T21:00", priceFrom: 2000, image: "/images/salsa.jpg" },
  { slug: "open-mic-cafe-des-arts", title: "Open mic : la scène est à vous", category: "concerts", venue: "Café des arts", city: "Lomé", start: "2026-11-29T18:30", priceFrom: 0, image: "/images/open-mic.jpg" },
  { slug: "lome-unplugged", title: "Lomé Unplugged", category: "concerts", venue: "La Marina", city: "Lomé", start: "2026-12-02T20:00", priceFrom: 3000, image: "/images/unplugged.jpg" },
  { slug: "afro-night-vol-7", title: "Afro Night Vol. 7", category: "soirees", venue: "Le Patio", city: "Lomé", start: "2026-12-04T22:00", priceFrom: 3000, image: "/images/afro-night.jpg", popular: true },
  { slug: "soiree-annees-90", title: "Soirée années 90", category: "soirees", venue: "Club 228", city: "Lomé", start: "2026-12-04T23:00", priceFrom: 2500, image: "/images/annees-90.jpg" },
  { slug: "jazz-au-jardin", title: "Jazz au jardin", category: "concerts", venue: "Institut français", city: "Lomé", start: "2026-12-05T19:00", priceFrom: 2000, image: "/images/jazz.jpg", popular: true },
  { slug: "derby-de-lome", title: "Derby de Lomé", category: "sport", venue: "Stade de Kégué", city: "Lomé", start: "2026-12-06T16:00", priceFrom: 1000, image: "/images/football.jpg", popular: true },

  // Plus tard en décembre
  { slug: "lome-tech-days", title: "Lomé Tech Days", category: "conferences", venue: "Palais des congrès", city: "Lomé", start: "2026-12-10T09:00", priceFrom: 0, image: "/images/conference.jpg", popular: true },
  { slug: "rire-a-lome-fin-annee", title: "Rire à Lomé, spécial fin d'année", category: "humour", venue: "Centre culturel", city: "Lomé", start: "2026-12-11T20:00", priceFrom: 3500, image: "/images/standup.jpg", popular: true },
  { slug: "lagune-sound-festival", title: "Lagune Sound Festival", category: "festivals", venue: "Esplanade de la plage", city: "Lomé", start: "2026-12-12T16:00", priceFrom: 5000, image: "/images/festival.jpg" },
  { slug: "228-rap-live", title: "228 Rap Live", category: "concerts", venue: "Esplanade d'Agoè", city: "Lomé", start: "2026-12-18T20:00", priceFrom: 5000, image: "/images/rap.jpg", popular: true },
  { slug: "kpalime-live", title: "Kpalimé Live", category: "concerts", venue: "Place du marché", city: "Kpalimé", start: "2026-12-19T18:00", priceFrom: 2500, image: "/images/kpalime-live.jpg", popular: true },
  { slug: "nuit-du-gospel", title: "Nuit du gospel", category: "concerts", venue: "Palais des congrès", city: "Lomé", start: "2026-12-20T18:00", priceFrom: 2000, image: "/images/gospel.jpg", popular: true },
  { slug: "reveillon-sur-la-plage", title: "Réveillon sur la plage", category: "soirees", venue: "Plage de Lomé", city: "Lomé", start: "2026-12-31T21:00", priceFrom: 10000, image: "/images/reveillon.jpg", popular: true },
];

/** Les 9 jours qui suivent la date de référence de la maquette */
export const thisWeek = events.filter((e) => e.start >= "2026-11-28" && e.start < "2026-12-07");

export const featured = {
  slug: "lagune-sound-festival",
  title: ["Lagune Sound", "Festival"],
  dates: "Samedi 12 et dimanche 13 décembre",
  start: "2026-12-12T16:00:00Z",
  place: "Esplanade de la plage, Lomé",
  pitch:
    "Deux jours face à la mer, quatre scènes et le meilleur de la scène togolaise et ouest-africaine. Les portes ouvrent à 16h.",
  image: "/images/festival.jpg",
  tiers: [
    { name: "Standard", detail: "Accès aux deux jours", price: 5000, status: "available" as const },
    { name: "VIP", detail: "Espace lounge et entrée rapide", price: 15000, status: "few" as const, left: 42 },
    { name: "VVIP", detail: "Carré face à la scène, boissons offertes", price: 30000, status: "soldout" as const },
  ],
};

export function matches(e: EventItem, filter: Filter, query: string) {
  const q = query.trim().toLowerCase();
  const okFilter =
    filter === "tout" ? true : filter === "gratuit" ? e.priceFrom === 0 : e.category === filter;
  const okQuery =
    !q || [e.title, e.venue, e.city, categoryLabels[e.category]].some((s) => s.toLowerCase().includes(q));
  return okFilter && okQuery;
}
