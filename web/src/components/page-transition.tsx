import { ViewTransition, type ReactNode } from "react";

/**
 * Enveloppe le contenu d'une page pour les transitions de navigation :
 * glissement vers l'avant / l'arrière selon le lien, sinon un fondu court.
 * Le menu (site-header) reste immobile.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page-fade" }}
      exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page-fade" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}

/** Nom partagé entre l'affiche d'une carte et celle de la page événement */
export const posterName = (slug: string) => `poster-${slug}`;
