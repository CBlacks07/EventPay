"use client";

import { Menu, X } from "lucide-react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { site } from "@/lib/site";
import { SearchPalette } from "./search-palette";
import { EASE, getLenis, scrollToId } from "./providers";

const links = [
  { id: "cette-semaine", label: "Cette semaine" },
  { id: "a-l-affiche", label: "Explorer" },
  { id: "comment-ca-marche", label: "Comment ça marche" },
  { id: "organisateurs", label: "Organisateurs" },
];

export function Nav() {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const onHome = pathname === "/";

  // La barre se densifie dès qu'on quitte le haut de page,
  // se cache quand on descend et revient dès qu'on remonte.
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setScrolled(y > 24);
    if (y > 640 && y > prev + 2) setHidden(true);
    else if (y < prev - 2) setHidden(false);
  });

  useEffect(() => {
    const lenis = getLenis();
    if (open) {
      lenis?.stop();
      document.documentElement.style.overflow = "hidden";
    } else {
      lenis?.start();
      document.documentElement.style.overflow = "";
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (id: string) => {
    setOpen(false);
    // Depuis une autre page : on revient à l'accueil, à la bonne section
    if (!onHome) {
      router.push(`/#${id}`);
      return;
    }
    // Laisse le menu se refermer avant de défiler
    window.setTimeout(() => scrollToId(id), open ? 280 : 0);
  };

  return (
    <>
      <motion.header
        className="fixed inset-x-0 top-0 z-50"
        // Le menu reste immobile pendant les transitions de page
        style={{ viewTransitionName: "site-header" }}
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: EASE, delay: 0.1 }}
      >
        <motion.div
          animate={{ y: hidden && !open ? "-105%" : "0%" }}
          transition={{ duration: 0.45, ease: EASE }}
          className={`border-b transition-[background-color,border-color,padding,backdrop-filter] duration-500 ease-sortie ${
            scrolled
              ? "border-ligne bg-nuit/75 py-3 backdrop-blur-xl"
              : "border-transparent bg-transparent py-5"
          }`}
        >
          <div className="site-container flex items-center justify-between gap-6">
            <Link
              href="/"
              onClick={(e) => {
                // Sur l'accueil : on remonte en douceur au lieu de recharger
                if (!onHome) return;
                e.preventDefault();
                const lenis = getLenis();
                if (lenis) lenis.scrollTo(0);
                else window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="type-display text-[1.75rem] leading-none"
            >
              {site.name}
            </Link>

            <nav aria-label="Navigation principale" className="hidden md:block">
              <ul className="flex items-center gap-8 text-[0.9375rem] text-blanc/70">
                {links.map((l) => (
                  <li key={l.id}>
                    <a
                      href={`#${l.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        go(l.id);
                      }}
                      className="transition-colors duration-300 hover:text-blanc"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="flex items-center gap-2">
              <SearchPalette />
              <Link
                href="/mes-tickets"
                className="hidden rounded-full border border-ligne px-4 py-2.5 text-sm font-semibold transition-colors duration-300 hover:border-blanc/30 sm:inline-flex"
              >
                Mes tickets
              </Link>
              <Link
                href="/organisateur"
                className="hidden rounded-full bg-blanc px-5 py-2.5 text-sm font-semibold text-nuit transition-colors duration-300 hover:bg-white sm:inline-flex"
              >
                Publier un événement
              </Link>
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="grid size-11 place-items-center rounded-full border border-ligne bg-nuit/40 backdrop-blur md:hidden"
                aria-label="Ouvrir le menu"
                aria-expanded={open}
              >
                <Menu className="size-5" aria-hidden />
              </button>
            </div>
          </div>
        </motion.div>
      </motion.header>

      {/* Menu mobile plein écran */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[60] flex flex-col bg-nuit md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            transition={{ duration: 0.3 }}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
          >
            <div className="site-container flex items-center justify-between py-5">
              <span className="type-display text-[1.75rem] leading-none">{site.name}</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid size-11 place-items-center rounded-full border border-ligne"
                aria-label="Fermer le menu"
                autoFocus
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <nav aria-label="Navigation mobile" className="site-container mt-10 flex-1">
              <ul className="space-y-2">
                {links.map((l, i) => (
                  <li key={l.id} className="overflow-hidden">
                    <motion.a
                      href={`#${l.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        go(l.id);
                      }}
                      className="type-display block py-1 text-5xl"
                      initial={{ y: "100%" }}
                      animate={{ y: "0%" }}
                      transition={{ duration: 0.6, ease: EASE, delay: 0.08 + i * 0.06 }}
                    >
                      {l.label}
                    </motion.a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="site-container pb-8">
              <Link
                href="/mes-tickets"
                onClick={() => setOpen(false)}
                className="mb-3 block w-full rounded-full border border-ligne py-4 text-center text-base font-semibold"
              >
                Mes tickets
              </Link>
              <Link
                href="/organisateur"
                onClick={() => setOpen(false)}
                className="block w-full rounded-full bg-blanc py-4 text-center text-base font-semibold text-nuit"
              >
                Publier un événement
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
