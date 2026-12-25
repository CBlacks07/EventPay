"use client";

import Lenis from "lenis";
import { MotionConfig } from "motion/react";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";

export const EASE = [0.22, 1, 0.36, 1] as const;
export const NAV_OFFSET = -72;

let lenis: Lenis | null = null;

export function getLenis() {
  return lenis;
}

/**
 * Next 16 garde les pages déjà visitées en mémoire, cachées (React <Activity>) :
 * un même id peut donc exister deux fois. On ne vise que l'élément visible.
 */
function visibleById(id: string) {
  return [...document.querySelectorAll<HTMLElement>(`[id="${CSS.escape(id)}"]`)].find(
    (el) => el.getClientRects().length > 0,
  );
}

/** Défilement doux vers une section (repli natif si Lenis est désactivé) */
export function scrollToId(id: string, immediate = false) {
  const el = visibleById(id);
  if (!el) return false;
  if (lenis) lenis.scrollTo(el, { offset: NAV_OFFSET, immediate });
  else el.scrollIntoView({ behavior: immediate ? "auto" : "smooth", block: "start" });
  return true;
}

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    // Pas de défilement "glissé" si la personne a demandé moins d'animations
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    lenis = new Lenis({ autoRaf: true, lerp: 0.11, anchors: { offset: NAV_OFFSET } });
    return () => {
      lenis?.destroy();
      lenis = null;
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user" transition={{ ease: EASE }}>
      {/* Lit l'adresse : isolé dans Suspense pour ne pas bloquer le pré-rendu des pages */}
      <Suspense fallback={null}>
        <ScrollReset />
      </Suspense>
      {children}
    </MotionConfig>
  );
}

function ScrollReset() {
  const pathname = usePathname();

  // À chaque changement de page : en haut, ou directement à la section demandée (/#section)
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    let frame = 0;
    let tries = 0;
    // On attend que la nouvelle page soit réellement affichée (max ~1 s)
    const run = () => {
      if (id) {
        if (scrollToId(id, true) || ++tries > 60) return;
      } else {
        if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
        else window.scrollTo(0, 0);
        if (++tries > 3) return;
      }
      frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
}
