import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ScannerApp } from "@/components/scanner/scanner-app";
import { site } from "@/lib/site";
import { listPublishedEvents } from "@/server/catalog";
import { staffSessionEvent } from "@/server/staff";

export const metadata: Metadata = {
  title: `Contrôle des entrées : ${site.name}`,
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#09090b" };

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-svh bg-nuit" />}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  await connection();
  const sessionEvent = await staffSessionEvent();
  // Événements à venir (à partir de la date de référence de la maquette)
  const list = (await listPublishedEvents())
    .filter((e) => e.start >= site.today)
    .map((e) => ({ slug: e.slug, title: e.title, start: e.start, venue: e.venue, city: e.city }));
  return (
    <ScannerApp
      sessionEvent={sessionEvent}
      events={list}
    />
  );
}
