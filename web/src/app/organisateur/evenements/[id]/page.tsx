import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, Ticket } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PublishToggle, StaffCodeBox } from "@/components/organizer/event-controls";
import { EventForm } from "@/components/organizer/event-form";
import { OrganizerShell, StatCard, StatusBadge } from "@/components/organizer/shell";
import type { Category } from "@/data/events";
import { group, longDate, time } from "@/lib/format";
import { site } from "@/lib/site";
import { currentOrganizer, ownedEvent } from "@/server/organizer-auth";
import { COMMISSION_RATE, eventDashboard } from "@/server/organizer-data";

export const metadata: Metadata = { title: `Gérer l'événement : ${site.name}`, robots: { index: false } };

export default function Page({ params }: PageProps<"/organisateur/evenements/[id]">) {
  return (
    <Suspense fallback={<OrganizerShell>{null}</OrganizerShell>}>
      <Manage params={params} />
    </Suspense>
  );
}

const fmtDateTime = (d: Date | null) =>
  d ? d.toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lome" }) : "";

async function Manage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const org = await currentOrganizer();
  if (!org) redirect("/organisateur/connexion");
  const { id } = await params;
  if (!(await ownedEvent(org.id, id))) notFound();
  const data = await eventDashboard(id);
  if (!data) notFound();
  const { ev, tiers } = data;
  const capacity = tiers.some((t) => t.capacity === null) ? null : tiers.reduce((a, t) => a + (t.capacity ?? 0), 0);
  const [date, hour] = ev.start.split("T");

  return (
    <OrganizerShell name={org.name}>
      <Link href="/organisateur" className="inline-flex items-center gap-2 text-sm text-gris hover:text-blanc">
        <ArrowLeft className="size-4" aria-hidden />
        Mes événements
      </Link>

      <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-5">
          <span className="relative hidden size-24 shrink-0 overflow-hidden rounded-2xl sm:block">
            <Image src={ev.image} alt="" fill sizes="96px" className="object-cover" />
          </span>
          <div>
            <StatusBadge status={ev.status} />
            <h1 className="type-display mt-2 text-[clamp(2.5rem,6vw,4rem)]">{ev.title}</h1>
            <p className="mt-1 text-gris">
              {longDate(ev.start)} à {time(ev.start)}, {ev.venue}, {ev.city}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-start gap-3">
          {ev.status === "published" && (
            <Link
              href={`/evenement/${ev.slug}`}
              target="_blank"
              className="inline-flex items-center gap-2 rounded-full border border-ligne px-6 py-3.5 font-semibold hover:border-blanc/30"
            >
              <ExternalLink className="size-4" aria-hidden />
              Voir la page
            </Link>
          )}
          <Link
            href={`/organisateur/evenements/${ev.id}/papier`}
            className="inline-flex items-center gap-2 rounded-full border border-ligne px-6 py-3.5 font-semibold hover:border-blanc/30"
          >
            <Ticket className="size-4" aria-hidden />
            Tickets papier
          </Link>
          <PublishToggle eventId={ev.id} published={ev.status === "published"} />
        </div>
      </div>

      {ev.blockedReason && (
        <p className="mt-8 rounded-[22px] border border-[#fb7185]/40 bg-[#fb7185]/10 p-5 text-[#fda4af]">
          Cet événement a été bloqué par l&apos;équipe : {ev.blockedReason}. Contacte-nous pour le débloquer.
        </p>
      )}
      {!ev.blockedReason && org.status === "pending" && (
        <p className="mt-8 rounded-[22px] border border-cyan/30 bg-cyan/10 p-5 text-cyan">
          Ton compte est en cours de validation : tu pourras mettre cet événement en ligne dès qu&apos;il sera validé.
        </p>
      )}

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Tickets vendus" value={group(data.sold)} hint={capacity ? `sur ${group(capacity)} places` : "Places illimitées"} />
        <StatCard label="Entrées validées" value={group(data.entered)} hint={data.sold ? `${Math.round((data.entered / data.sold) * 100)} % des tickets` : undefined} />
        <StatCard label="Recettes en ligne" value={`${group(data.revenue)} F`} hint="Tickets papier : voir « Tickets papier »" />
        <StatCard
          label="À te reverser"
          value={`${group(data.revenue - data.commission)} F`}
          hint={`Après ${Math.round(COMMISSION_RATE * 100)} % de commission (exemple)`}
        />
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="rounded-[22px] border border-ligne bg-surface p-6">
          <h2 className="text-lg font-semibold">Ventes par tarif</h2>
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-gris">
              <tr className="border-b border-ligne">
                <th className="py-2 font-normal">Tarif</th>
                <th className="py-2 text-right font-normal">Prix</th>
                <th className="py-2 text-right font-normal">Vendus</th>
                <th className="py-2 text-right font-normal">Restants</th>
              </tr>
            </thead>
            <tbody>
              {tiers.map((t) => (
                <tr key={t.id} className="border-b border-ligne last:border-0">
                  <td className="py-3 font-medium">{t.name}</td>
                  <td className="py-3 text-right whitespace-nowrap">{t.price === 0 ? "Gratuit" : `${group(t.price)} F`}</td>
                  <td className="py-3 text-right">{group(t.sold)}</td>
                  <td className="py-3 text-right">
                    {t.capacity === null ? "∞" : t.capacity - t.sold === 0 ? <span className="text-gris">Complet</span> : group(t.capacity - t.sold)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <StaffCodeBox eventId={ev.id} hasCode={!!ev.staffCodeHash} />
      </div>

      <section className="mt-10 rounded-[22px] border border-ligne bg-surface p-6">
        <h2 className="text-lg font-semibold">Dernières commandes</h2>
        {data.orders.length === 0 ? (
          <p className="mt-3 text-gris">Pas encore de vente. Partage le lien de ta page sur WhatsApp pour lancer les réservations.</p>
        ) : (
          <ul className="mt-4 divide-y divide-ligne text-sm">
            {data.orders.map((o) => (
              <li key={o.ref} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  <span className="font-medium">{o.buyer}</span>
                  <span className="ml-2 text-gris">
                    {o.tickets} ticket{o.tickets > 1 ? "s" : ""}, commande {o.ref}
                  </span>
                </span>
                <span className="flex items-center gap-4 text-gris">
                  <span>{fmtDateTime(o.paidAt)}</span>
                  <span className="font-semibold text-blanc">{o.total === 0 ? "Gratuit" : `${group(o.total)} F`}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-14 max-w-4xl">
        <h2 className="type-display text-4xl">Modifier l&apos;événement</h2>
        <div className="mt-8">
          <EventForm
            eventId={ev.id}
            initial={{
              title: ev.title,
              category: ev.category as Category,
              date,
              time: hour,
              venue: ev.venue,
              city: ev.city,
              image: ev.image,
              about: ev.about,
              program: ev.program.join("\n"),
              adultsOnly: ev.adultsOnly,
              tiers: tiers.map((t) => ({ id: t.id, name: t.name, detail: t.detail, price: t.price, capacity: t.capacity, sold: t.sold })),
            }}
          />
        </div>
      </section>
    </OrganizerShell>
  );
}
