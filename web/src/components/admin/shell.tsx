import { LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "@/lib/site";
import { adminSignOut } from "@/server/admin-actions";

const tabs = [
  { href: "/admin", label: "Vue d'ensemble" },
  { href: "/admin/organisateurs", label: "Organisateurs" },
  { href: "/admin/evenements", label: "Événements" },
  { href: "/admin/commandes", label: "Commandes et tickets" },
  { href: "/admin/clients", label: "Clients" },
  { href: "/admin/journal", label: "Journal" },
];

/** Cadre commun de l'administration (onglets + compte connecté) */
export function AdminShell({ active, name, children }: { active?: string; name?: string; children: ReactNode }) {
  return (
    <div className="min-h-svh">
      <header className="border-b border-ligne bg-surface/40">
        <div className="site-container flex items-center justify-between gap-4 py-4">
          <div className="flex items-baseline gap-3">
            <Link href="/" className="type-display text-[1.75rem] leading-none">
              {site.name}
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ea580c]/15 px-2.5 py-0.5 text-xs font-semibold text-[#fdba74]">
              <ShieldCheck className="size-3.5" aria-hidden />
              Administration
            </span>
          </div>
          {name && (
            <div className="flex items-center gap-4">
              <Link href="/admin/mot-de-passe" className="hidden text-sm hover:text-violet sm:block" title="Changer mon mot de passe">
                {name}
              </Link>
              <form action={adminSignOut}>
                <button type="submit" className="inline-flex items-center gap-2 rounded-full border border-ligne px-4 py-2 text-sm hover:border-blanc/30">
                  <LogOut className="size-4" aria-hidden />
                  Déconnexion
                </button>
              </form>
            </div>
          )}
        </div>
        {name && (
          <nav aria-label="Administration" className="site-container no-scrollbar flex gap-1 overflow-x-auto pb-3">
            {tabs.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active === t.href ? "page" : undefined}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  active === t.href ? "bg-blanc text-nuit" : "text-blanc/70 hover:text-blanc"
                }`}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main className="site-container py-10">{children}</main>
    </div>
  );
}

/** Bouton d'action qui demande d'abord un motif (noté dans le journal) */
export function ReasonAction({
  label,
  action,
  placeholder,
  tone = "danger",
}: {
  label: string;
  action: (form: FormData) => Promise<void>;
  placeholder: string;
  tone?: "danger" | "neutral";
}) {
  return (
    <details className="group relative">
      <summary
        className={`inline-flex cursor-pointer list-none items-center rounded-full border px-4 py-2 text-sm font-semibold [&::-webkit-details-marker]:hidden ${
          tone === "danger"
            ? "border-[#fb7185]/40 text-[#fda4af] hover:bg-[#fb7185]/10 group-open:bg-[#fb7185]/10"
            : "border-ligne hover:border-blanc/30 group-open:border-blanc/30"
        }`}
      >
        {label}
      </summary>
      {/* Petite fenêtre sous le bouton : le motif est obligatoire et noté dans le journal */}
      <form
        action={action}
        className="absolute top-full left-0 z-30 mt-2 sm:right-0 sm:left-auto w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-ligne bg-surface-haute p-4 shadow-[0_20px_60px_-15px_rgb(0_0_0/0.8)]"
      >
        <label className="block text-sm font-medium">
          {label} : pourquoi ?
          <input
            name="reason"
            required
            maxLength={300}
            autoFocus
            placeholder={placeholder}
            className="mt-2 w-full rounded-xl border border-ligne bg-nuit px-3 py-2.5 text-sm text-blanc outline-none placeholder:text-gris/70 focus:border-violet/70"
          />
        </label>
        <p className="mt-2 text-xs text-gris">Le motif est noté dans le journal.</p>
        <button
          type="submit"
          className={`mt-3 w-full rounded-full px-4 py-2.5 text-sm font-semibold ${tone === "danger" ? "bg-[#dc2626] text-white" : "bg-blanc text-nuit"}`}
        >
          Confirmer
        </button>
      </form>
    </details>
  );
}

export function Pill({ tone, children }: { tone: "ok" | "warn" | "bad" | "muted"; children: ReactNode }) {
  const cls = {
    ok: "bg-cyan/15 text-cyan",
    warn: "bg-[#ea580c]/15 text-[#fdba74]",
    bad: "bg-[#dc2626]/15 text-[#fda4af]",
    muted: "bg-surface-haute text-gris",
  }[tone];
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}>{children}</span>;
}

export const fmtWhen = (d: Date | null) =>
  d ? d.toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lome" }) : "";
