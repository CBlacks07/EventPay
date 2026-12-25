import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import QRCode from "qrcode";
import { Suspense } from "react";
import { PrintButton } from "@/components/organizer/print-button";
import { group, longDate, time } from "@/lib/format";
import { site } from "@/lib/site";
import { currentOrganizer } from "@/server/organizer-auth";
import { batchForPrint, serialLabel } from "@/server/paper";

export const metadata: Metadata = { title: `Planche de tickets : ${site.name}`, robots: { index: false } };

export default function Page({ params }: PageProps<"/organisateur/evenements/[id]/papier/[batchId]/imprimer">) {
  return (
    <Suspense fallback={null}>
      <Sheet params={params} />
    </Suspense>
  );
}

// Planche simple, en noir sur blanc : à imprimer directement, ou à donner à
// l'imprimeur comme modèle (il peut aussi utiliser le fichier CSV avec son propre design).
async function Sheet({ params }: { params: Promise<{ batchId: string }> }) {
  await connection();
  const org = await currentOrganizer();
  if (!org) redirect("/organisateur/connexion");
  const { batchId } = await params;
  const data = await batchForPrint(batchId, org.id);
  if (!data) notFound();
  const { batch, ev, tickets } = data;
  const qrs = await Promise.all(
    tickets.map((t) => QRCode.toString(t.token, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#000", light: "#fff" } })),
  );

  return (
    <div className="min-h-svh bg-white text-black print:min-h-0">
      <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-4 px-4 py-6 print:hidden">
        <div>
          <p className="text-xl font-bold">
            {ev.title} : {tickets.length} tickets {batch.tierName}
          </p>
          <p className="text-sm text-neutral-600">
            Imprime sur du papier A4 (10 tickets par page), ou envoie cette page à ton imprimeur comme modèle. Chaque QR code ne passe
            qu&apos;une seule fois à l&apos;entrée.
          </p>
        </div>
        <PrintButton />
      </div>

      <div className="mx-auto grid max-w-[210mm] grid-cols-2 gap-[4mm] px-4 pb-10 print:gap-[3mm] print:px-0 print:pb-0">
        {tickets.map((t, i) => (
          <div
            key={t.id}
            className="flex h-[52mm] break-inside-avoid items-center gap-4 rounded-lg border border-dashed border-neutral-400 p-[4mm]"
          >
            <div className="size-[38mm] shrink-0 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qrs[i] }} />
            <div className="min-w-0 text-[11px] leading-snug">
              <p className="text-[13px] font-bold">{ev.title}</p>
              <p>
                {longDate(ev.start)}, {time(ev.start)}
              </p>
              <p>
                {ev.venue}, {ev.city}
              </p>
              <p className="mt-1.5 font-semibold">
                {batch.tierName}, {batch.unitPrice === 0 ? "gratuit" : `${group(batch.unitPrice)} FCFA`}
              </p>
              <p className="mt-1.5 text-[15px] font-bold">{serialLabel(t.serial)}</p>
              <p className="font-mono tracking-wider">{t.code}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
