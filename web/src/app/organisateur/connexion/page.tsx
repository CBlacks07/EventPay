import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/organizer/auth-form";
import { OrganizerShell } from "@/components/organizer/shell";
import { site } from "@/lib/site";
import { currentOrganizer } from "@/server/organizer-auth";

export const metadata: Metadata = { title: `Espace organisateur : ${site.name}`, robots: { index: false } };

export default function Page() {
  return (
    <OrganizerShell>
      <Suspense fallback={<div className="mx-auto h-96 max-w-md animate-pulse rounded-[28px] bg-surface" />}>
        <Gate />
      </Suspense>
    </OrganizerShell>
  );
}

async function Gate() {
  await connection();
  if (await currentOrganizer()) redirect("/organisateur");
  return <AuthForm />;
}
