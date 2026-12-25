// Nom provisoire : on change tout ici le jour où le vrai nom est choisi.
export const site = {
  name: "Onva",
  tagline: "Tout ce qui se passe au Togo, au même endroit.",
  description:
    "Concerts, soirées, festivals, matchs… Découvre les événements au Togo et prends ton ticket avec Flooz ou Mixx by Yas. Pas besoin de compte pour regarder.",
  cities: ["Lomé", "Kara", "Kpalimé", "Sokodé", "Atakpamé"],
};

/**
 * Date du jour à Lomé (UTC+0), au format AAAA-MM-JJ.
 * NEXT_PUBLIC_SITE_TODAY permet de figer la date en développement
 * (les événements d'exemple sont prévus autour du 28 novembre 2026).
 */
export function todayKey(now = new Date()) {
  return process.env.NEXT_PUBLIC_SITE_TODAY || now.toISOString().slice(0, 10);
}

/** Ajoute n jours à une date AAAA-MM-JJ */
export function addDays(key: string, n: number) {
  return new Date(Date.parse(`${key}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}
