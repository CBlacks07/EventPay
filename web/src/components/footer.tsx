import Link from "next/link";
import { site } from "@/lib/site";

// Les liens « # » mènent à des pages qui n'existent pas encore
const columns = [
  {
    title: "Découvrir",
    links: [
      { label: "Tous les événements", href: "/#a-l-affiche" },
      { label: "Cette semaine", href: "/#cette-semaine" },
      { label: "Mes tickets", href: "/mes-tickets" },
    ],
  },
  {
    title: "Organisateurs",
    links: [
      { label: "Publier un événement", href: "/organisateur" },
      { label: "Espace organisateur", href: "/organisateur/connexion" },
      { label: "Scanner les tickets", href: "/scanner" },
    ],
  },
  {
    title: "Aide",
    links: [
      { label: "Assistance", href: "#" },
      { label: "Conditions d'utilisation", href: "#" },
      { label: "Confidentialité", href: "#" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-ligne">
      <div className="site-container grid gap-12 pt-16 pb-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <p className="type-display text-4xl">{site.name}</p>
          <p className="mt-3 max-w-xs text-gris">{site.tagline}</p>
          <p className="mt-6 text-sm text-gris">{site.cities.join(", ")}</p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <p className="text-sm font-semibold">{col.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-gris">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="transition-colors duration-300 hover:text-blanc">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="site-container flex flex-col gap-2 border-t border-ligne py-6 text-sm text-gris sm:flex-row sm:justify-between">
        <p>© 2026 {site.name}. Fait à Lomé.</p>
        <p>Paiement par Flooz, Mixx by Yas ou carte bancaire.</p>
      </div>

      {/* Le nom en très grand, coupé par le bas de la page */}
      <p
        aria-hidden
        className="type-display pointer-events-none -mb-[0.18em] select-none text-center text-[30vw] leading-[0.8] text-surface/80"
      >
        {site.name}
      </p>
    </footer>
  );
}
