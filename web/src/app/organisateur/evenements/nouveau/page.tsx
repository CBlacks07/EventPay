import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventForm } from "@/components/organizer/event-form";
import { OrganizerShell } from "@/components/organizer/shell";
import { site } from "@/lib/site";
import { currentOrganizer } from "@/server/organizer-auth";

export const metadata: Metadata = { title: `Nouvel événement : ${site.name}`, robots: { index: false } };

export default function Page() {
  return (
    <Suspense fallback={<OrganizerShell>{null}</OrganizerShell>}>
      <NewEvent />
    </Suspense>
  );
}

async function NewEvent() {
  await connection();
  const org = await currentOrganizer();
  if (!org) redirect("/organisateur/connexion");
  return (
    <OrganizerShell name={org.name}>
      <Link href="/organisateur" className="inline-flex items-center gap-2 text-sm text-gris hover:text-blanc">
        <ArrowLeft className="size-4" aria-hidden />
        Mes événements
      </Link>
      <h1 className="type-display mt-4 text-[clamp(2.75rem,6vw,4.5rem)]">Nouvel événement</h1>
      <p className="mt-2 max-w-xl text-lg text-gris">Quelques minutes suffisent. Tu pourras tout modifier ensuite.</p>
      <div className="mt-10 max-w-4xl">
        <EventForm />
      </div>
    </OrganizerShell>
  );
}
