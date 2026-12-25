import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Suspense } from "react";
import { Checkout, EmptyCart } from "@/components/checkout/checkout";
import { site } from "@/lib/site";
import { getPublicEvent } from "@/server/catalog";

export const metadata: Metadata = {
  title: `Ta commande : ${site.name}`,
  robots: { index: false },
};

// En-tête volontairement réduit : pendant l'achat, on ne distrait pas
export default function Page({ searchParams }: PageProps<"/commande">) {
  return (
    <>
      <header className="border-b border-ligne">
        <div className="site-container flex items-center justify-between py-5">
          <Link href="/" className="type-display text-[1.75rem] leading-none">
            {site.name}
          </Link>
          <p className="flex items-center gap-2 text-sm text-gris">
            <ShieldCheck className="size-4 text-cyan" aria-hidden />
            Paiement sécurisé
          </p>
        </div>
      </header>
      <main className="site-container py-10 sm:py-16">
        <Suspense fallback={<div className="h-[60svh] animate-pulse rounded-[28px] bg-surface" />}>
          <CheckoutLoader searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

// Panier lu depuis l'adresse : ?e=slug&q=2-1-0 (quantité par tarif)
async function CheckoutLoader({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const slug = typeof sp.e === "string" ? sp.e : "";
  const q = (typeof sp.q === "string" ? sp.q : "").split("-").map((n) => Math.max(0, Math.min(10, Number(n) || 0)));
  const found = slug ? await getPublicEvent(slug) : null;
  if (!found) return <EmptyCart />;
  return <Checkout ev={found.ev} tiers={found.details.tiers} q={q} />;
}
