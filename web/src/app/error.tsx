"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Erreur inattendue : on explique simplement et on propose de réessayer */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="site-container grid min-h-[85svh] place-items-center py-20">
      <div className="max-w-lg text-center">
        <p className="text-gris">Petit souci de notre côté</p>
        <h1 className="type-display mt-3 text-[clamp(3rem,8vw,5.5rem)]">La page n&apos;a pas pu s&apos;afficher</h1>
        <p className="mt-5 text-lg text-gris">
          Ce n&apos;est pas toi. Réessaie dans un instant ; si ça continue, reviens à l&apos;accueil.
          {error.digest && <span className="mt-2 block text-sm">Référence : {error.digest}</span>}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className="rounded-full bg-violet-fort px-6 py-3.5 font-semibold text-white hover:bg-violet active:scale-[0.98]">
            Réessayer
          </button>
          <Link href="/" className="rounded-full border border-ligne px-6 py-3.5 font-semibold hover:border-blanc/30">
            Revenir à l&apos;accueil
          </Link>
        </div>
      </div>
    </main>
  );
}
