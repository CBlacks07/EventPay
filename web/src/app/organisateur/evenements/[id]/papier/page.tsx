import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PaperManager } from "@/components/organizer/paper-manager";
import { OrganizerShell, StatCard } from "@/components/organizer/shell";
import { group } from "@/lib/format";
import { site } from "@/lib/site";
import { currentOrganizer, ownedEvent } from "@/server/organizer-auth";
import { paperOverview } from "@/server/paper";

export const metadata: Metadata = { title: `Tickets papier : ${site.name}`, robots: { index: false } };

export default function Page({ params }: PageProps<"/organisateur/evenements/[id]/papier">) {
  return (
    <Suspense fallback={<OrganizerShell>{null}</OrganizerShell>}>
      <Paper params={params} />
    </Suspense>
  );
}

async function Paper({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const org = await currentOrganizer();
  if (!org) redirect("/organisateur/connexion");
  const { id } = await params;
  if (!(await ownedEvent(org.id, id))) notFound();
  const data = await paperOverview(id, org.id);
  if (!data) notFound();
  const { ev, totals } = data;

  return (
    <OrganizerShell name={org.name}>
      <Link href={`/organisateur/evenements/${ev.id}`} className="inline-flex items-center gap-2 text-sm text-gris hover:text-blanc">
        <ArrowLeft className="size-4" aria-hidden />
        {ev.title}
      </Link>
      <h1 className="type-display mt-4 text-[clamp(2.75rem,6vw,4.5rem)]">Tickets papier</h1>
      <p className="mt-2 max-w-2xl text-lg text-gris">
        Tu gardes ton imprimeur et tes revendeurs. Le site rend chaque ticket vérifiable à l&apos;entrée et calcule ce que chaque revendeur te
        doit.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Tickets papier créés" value={group(totals.printed)} />
        <StatCard label="Entrés avec un ticket papier" value={group(totals.entered)} />
        <StatCard label="Dû par les revendeurs" value={`${group(totals.due)} F`} hint="Tickets confiés, moins les invendus rendus" />
        <StatCard label="Déjà encaissé" value={`${group(totals.paid)} F`} hint={totals.due > totals.paid ? `Reste ${group(totals.due - totals.paid)} F` : undefined} />
      </div>

      <div className="mt-12">
        <PaperManager eventId={ev.id} tiers={data.tiers} batches={data.batches} accounts={data.accounts} />
      </div>
    </OrganizerShell>
  );
}
