// Formatage des dates et des prix, sans `new Date()` pendant le rendu
// (Next 16 + cacheComponents refuse l'heure courante dans le rendu statique).

const WEEKDAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const WEEKDAYS_SHORT = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MONTHS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];
const MONTHS_SHORT = [
  "janv.", "févr.", "mars", "avr.", "mai", "juin",
  "juil.", "août", "sept.", "oct.", "nov.", "déc.",
];

type Parts = { y: number; m: number; d: number; hh: string; mm: string; weekday: number };

// Jour de la semaine (algorithme de Sakamoto), 0 = dimanche
function weekdayOf(y: number, m: number, d: number) {
  const t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
  const yy = m < 3 ? y - 1 : y;
  return (yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) + t[m - 1] + d) % 7;
}

export function parts(iso: string): Parts {
  const [date, time = "00:00"] = iso.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":");
  return { y, m, d, hh, mm, weekday: weekdayOf(y, m, d) };
}

export const dayKey = (iso: string) => iso.slice(0, 10);
export const dayNumber = (iso: string) => String(parts(iso).d);
export const monthShort = (iso: string) => MONTHS_SHORT[parts(iso).m - 1];
export const weekdayShort = (iso: string) => WEEKDAYS_SHORT[parts(iso).weekday];

/** « 22h », « 19h30 » */
export function time(iso: string) {
  const { hh, mm } = parts(iso);
  return `${Number(hh)}h${mm === "00" ? "" : mm}`;
}

/** Heure d'ouverture des portes : 30 minutes avant le début */
export function doorsTime(iso: string) {
  const { hh, mm } = parts(iso);
  const total = (Number(hh) * 60 + Number(mm) - 30 + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}h${m === 0 ? "" : String(m).padStart(2, "0")}`;
}

/** « samedi 12 décembre » */
export function longDate(iso: string) {
  const p = parts(iso);
  return `${WEEKDAYS[p.weekday]} ${p.d === 1 ? "1er" : p.d} ${MONTHS[p.m - 1]}`;
}

/** Groupes de milliers séparés par une espace fine insécable */
export function group(n: number) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** « 0 commande », « 1 commande », « 3 commandes » */
export function plural(n: number, one: string, many = `${one}s`) {
  return `${group(n)} ${n > 1 ? many : one}`;
}

export function price(n: number) {
  return n === 0 ? "Gratuit" : `${group(n)} FCFA`;
}
