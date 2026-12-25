"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-3 text-sm font-semibold text-white"
    >
      <Printer className="size-4" aria-hidden />
      Imprimer ou enregistrer en PDF
    </button>
  );
}
