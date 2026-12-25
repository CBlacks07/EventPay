import { LogOut } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "@/lib/site";
import { signOut } from "@/server/organizer-actions";

/** Cadre commun des pages de l'espace organisateur */
export function OrganizerShell({ name, children }: { name?: string; children: ReactNode }) {
  return (
    <div className="min-h-svh">
      <header className="border-b border-ligne">
        <div className="site-container flex items-center justify-between gap-4 py-4">
          <div className="flex items-baseline gap-3">
            <Link href="/" className="type-display text-[1.75rem] leading-none">
              {site.name}
            </Link>
            <Link href="/organisateur" className="hidden text-sm text-gris hover:text-blanc sm:inline">
              Espace organisateur
            </Link>
          </div>
          {name && (
            <div className="flex items-center gap-4">
              <p className="hidden text-sm sm:block">{name}</p>
              <form action={signOut}>
                <button type="submit" className="inline-flex items-center gap-2 rounded-full border border-ligne px-4 py-2 text-sm hover:border-blanc/30">
                  <LogOut className="size-4" aria-hidden />
                  Déconnexion
                </button>
              </form>
            </div>
          )}
        </div>
      </header>
      <main className="site-container py-10 sm:py-14">{children}</main>
    </div>
  );
}

export function StatusBadge({ status }: { status: "draft" | "published" }) {
  return status === "published" ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan/15 px-2.5 py-0.5 text-xs font-medium text-cyan">
      <span className="size-1.5 rounded-full bg-cyan" aria-hidden />
      En ligne
    </span>
  ) : (
    <span className="rounded-full bg-surface-haute px-2.5 py-0.5 text-xs font-medium text-gris">Brouillon</span>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[22px] border border-ligne bg-surface p-5">
      <p className="text-sm text-gris">{label}</p>
      <p className="type-display mt-2 text-4xl">{value}</p>
      {hint && <p className="mt-1 text-sm text-gris">{hint}</p>}
    </div>
  );
}
