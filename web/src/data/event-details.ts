// Contenu de démonstration (tout est fictif : organisateurs, artistes, textes).
// Il sert uniquement à remplir la base au premier démarrage (voir src/db/seed.ts).
import { featured } from "./events";

export type Tier = {
  name: string;
  detail: string;
  price: number;
  status: "available" | "few" | "soldout";
  left?: number;
};

export type EventDetails = {
  organizer: string;
  organizerEvents: number;
  about: string;
  program: string[];
  tiers: Tier[];
  adultsOnly?: boolean;
};

export type SeedDetails = {
  organizer: string;
  about: string;
  program: string[];
  adultsOnly?: boolean;
  /** Tarifs avec leur nombre de places (null = illimité) */
  tiers?: { name: string; detail: string; price: number; capacity: number | null }[];
};

const fromFeatured = featured.tiers.map((t) => ({
  name: t.name,
  detail: t.detail,
  price: t.price,
  capacity: t.status === "soldout" ? 0 : t.status === "few" ? (t.left ?? 20) : 800,
}));

export const seedDetails: Record<string, SeedDetails> = {
  "salsa-kizomba-le-ponton": {
    organizer: "Lomé Danse Club",
    about:
      "Une soirée pour danser sous les étoiles, au bord de la lagune. Initiation gratuite à 21h pour les débutants, puis piste ouverte jusqu'au bout de la nuit.",
    program: ["21h : initiation salsa avec Mawuli et Ama", "22h : DJ Kossi Latino aux platines", "Minuit : spéciale kizomba"],
    adultsOnly: true,
  },
  "open-mic-cafe-des-arts": {
    organizer: "Café des arts",
    about:
      "Chanteurs, slameurs, guitaristes : inscris-toi sur place et prends le micro pour dix minutes. Ou viens juste écouter les talents du quartier.",
    program: ["18h30 : inscriptions sur place", "19h : scène ouverte animée par Sena"],
  },
  "lome-unplugged": {
    organizer: "Collectif Unplugged",
    about:
      "Des artistes togolais revisitent leurs titres en acoustique, guitare et percussions. Une soirée intime, avec des places assises limitées.",
    program: ["Yao Mensah", "Kafui et ses musiciens", "Edem en acoustique"],
  },
  "afro-night-vol-7": {
    organizer: "Lomé Nights",
    about:
      "Le rendez-vous afro du premier vendredi du mois : afrobeats, amapiano et coupé-décalé jusqu'à l'aube, sur deux salles.",
    program: ["DJ Afi", "DJ Black Pearl", "MC Komla à l'ambiance"],
    adultsOnly: true,
  },
  "soiree-annees-90": {
    organizer: "Club 228",
    about: "Zouk, makossa, R&B et tous les tubes qui ont fait danser vos parents. Dress code : années 90, évidemment.",
    program: ["DJ Rétro Joe toute la nuit", "Concours du meilleur look à 1h"],
    adultsOnly: true,
  },
  "jazz-au-jardin": {
    organizer: "Collectif Jazz 228",
    about:
      "Un concert en plein air dans les jardins de l'Institut, entre jazz, highlife et afro-soul. Apporte ta natte, on s'occupe de la musique.",
    program: ["Quartet Akpé", "Elom au saxophone"],
  },
  "derby-de-lome": {
    organizer: "Ligue de football de Lomé",
    about: "Le choc de la saison entre les deux grands clubs de la capitale. Viens avec tes couleurs, l'ambiance est dans les tribunes.",
    program: ["14h : match des moins de 17 ans", "16h : coup d'envoi du derby"],
  },
  "lome-tech-days": {
    organizer: "Lomé Tech Days",
    about:
      "Deux jours de conférences et d'ateliers sur le numérique au Togo : paiement mobile, création d'entreprise, intelligence artificielle. L'entrée est gratuite, il suffit de réserver sa place.",
    program: ["Conférences le matin", "Ateliers pratiques l'après-midi", "Rencontres avec des startups togolaises"],
  },
  "rire-a-lome-fin-annee": {
    organizer: "Rire à Lomé",
    about: "Cinq humoristes togolais et un invité surprise pour finir l'année en riant de tout, et surtout de nous.",
    program: ["Plateau de cinq humoristes", "Invité surprise en fin de spectacle"],
  },
  "lagune-sound-festival": {
    organizer: "Lagune Sound",
    about: featured.pitch,
    program: [
      "Scène Lagune : têtes d'affiche",
      "Scène Plage : afro et amapiano",
      "Scène Découvertes : jeunes talents du Togo",
      "Village restauration et artisanat",
    ],
    tiers: fromFeatured,
  },
  "228-rap-live": {
    organizer: "228 Rap",
    about: "La nouvelle génération du rap togolais sur une même scène, avec des invités venus de Lomé, Kara et Sokodé.",
    program: ["19h : open mic", "20h30 : plateau rap 228"],
  },
  "kpalime-live": {
    organizer: "Kpalimé en fête",
    about: "Un concert en plein air au cœur de Kpalimé, avec les artistes de la région des Plateaux et des invités de Lomé.",
    program: ["Groupes de la région des Plateaux", "Invités de Lomé"],
  },
  "nuit-du-gospel": {
    organizer: "Gospel Togo",
    about: "Chorales et artistes gospel réunis pour une grande nuit de chants, juste avant Noël.",
    program: ["Chorales de Lomé", "Artistes gospel invités"],
  },
  "reveillon-sur-la-plage": {
    organizer: "Lomé Nights",
    about: "Passe en 2027 les pieds dans le sable : DJ toute la nuit, feu d'artifice à minuit et une coupe offerte.",
    program: ["21h : apéro au coucher de soleil", "Minuit : feu d'artifice", "Jusqu'à l'aube : DJ Afi"],
    adultsOnly: true,
    tiers: [
      { name: "Standard", detail: "Accès à la plage et coupe à minuit", price: 10000, capacity: 600 },
      { name: "VIP", detail: "Espace lounge face à la mer", price: 25000, capacity: 18 },
      { name: "Table 6 personnes", detail: "Table réservée et bouteille offerte", price: 150000, capacity: 12 },
    ],
  },
};

/** Tarifs par défaut d'un événement de démo */
export function defaultSeedTiers(priceFrom: number) {
  if (priceFrom === 0) return [{ name: "Entrée libre", detail: "Réserve ta place gratuitement", price: 0, capacity: 300 }];
  return [
    { name: "Standard", detail: "Accès à l'événement", price: priceFrom, capacity: 400 },
    { name: "VIP", detail: "Espace réservé et entrée rapide", price: Math.ceil((priceFrom * 3) / 500) * 500, capacity: 30 },
  ];
}
