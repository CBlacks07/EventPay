import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: `Page introuvable : ${site.name}` };

/** 404 : un ticket déchiré, et deux chemins pour repartir */
export default function NotFound() {
  return (
    <>
      <Nav />
      <main className="site-container grid min-h-[85svh] items-center gap-12 pt-32 pb-20 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="max-w-xl">
          <p className="text-gris">Erreur 404</p>
          <h1 className="type-display mt-3 text-[clamp(3.25rem,9vw,7rem)]">Cette sortie n&apos;existe pas (ou plus)</h1>
          <p className="mt-6 text-lg leading-relaxed text-gris">
            Le lien est peut-être incomplet, ou l&apos;événement a été retiré par son organisateur. Les bonnes soirées, elles, sont toujours là.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/#cette-semaine" className="rounded-full bg-violet-fort px-6 py-3.5 font-semibold text-white hover:bg-violet active:scale-[0.98]">
              Voir les sorties de la semaine
            </Link>
            <Link href="/" className="rounded-full border border-ligne px-6 py-3.5 font-semibold hover:border-blanc/30 active:scale-[0.98]">
              Revenir à l&apos;accueil
            </Link>
          </div>
        </div>

        {/* Le ticket déchiré : la moitié gauche glisse un peu */}
        <div aria-hidden className="relative mx-auto hidden h-72 w-80 sm:block">
          <div className="absolute top-6 left-0 w-40 -rotate-6 rounded-l-[22px] bg-surface p-6 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.9)] [clip-path:polygon(0_0,100%_0,92%_12%,100%_24%,90%_38%,100%_52%,92%_66%,100%_80%,91%_90%,100%_100%,0_100%)]">
            <p className="type-display text-7xl text-violet">40</p>
            <p className="mt-4 text-sm text-gris">Entrée</p>
          </div>
          <div className="absolute top-0 right-0 w-40 rotate-3 rounded-r-[22px] bg-surface-haute p-6 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.9)] [clip-path:polygon(8%_0,100%_0,100%_100%,9%_100%,0_90%,9%_80%,0_66%,8%_52%,0_38%,10%_24%,0_12%)]">
            <p className="type-display pl-4 text-7xl">4</p>
            <p className="mt-4 pl-4 text-sm text-gris">N° 0404</p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
