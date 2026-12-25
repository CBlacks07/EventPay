import type { IssuedTicket } from "@/server/orders";

/** Le ticket tel qu'on le montre à l'entrée : vrai QR code généré par le serveur */
export function TicketCard({
  ticket,
  title,
  when,
  place,
  index,
  count,
}: {
  ticket: IssuedTicket;
  title: string;
  when: string;
  place: string;
  index: number;
  count: number;
}) {
  const used = ticket.status === "used";
  const cancelled = ticket.status === "cancelled";
  return (
    <div className={used || cancelled ? "opacity-55" : undefined}>
      <div className="ticket-top rounded-t-[22px] bg-blanc p-5 text-nuit">
        <p className="text-xs font-medium text-nuit/60">
          {ticket.tierName}
          {count > 1 && `, ticket ${index + 1} sur ${count}`}
        </p>
        <p className="type-display mt-1 text-2xl">{title}</p>
        <p className="mt-1 text-xs text-nuit/60">
          {when}
          <br />
          {place}
        </p>
      </div>
      <div className="ticket-stub flex flex-col items-center rounded-b-[22px] bg-blanc p-5 text-nuit [&::before]:invert">
        <div
          className="size-40 [&_svg]:size-full"
          role="img"
          aria-label={`QR code du ticket ${ticket.code}`}
          // SVG produit par notre serveur (bibliothèque qrcode), pas par l'utilisateur
          dangerouslySetInnerHTML={{ __html: ticket.qrSvg }}
        />
        <p className="mt-3 text-sm font-semibold">{ticket.holderName}</p>
        <p className="text-xs text-nuit/60">{ticket.code}</p>
        {used && <p className="mt-2 rounded-full bg-nuit px-3 py-1 text-xs font-medium text-blanc">Déjà utilisé</p>}
        {cancelled && <p className="mt-2 rounded-full bg-[#dc2626] px-3 py-1 text-xs font-medium text-white">Annulé</p>}
      </div>
    </div>
  );
}
