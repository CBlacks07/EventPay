import { currentOrganizer } from "@/server/organizer-auth";
import { batchForPrint, serialLabel } from "@/server/paper";

// Fichier pour l'imprimeur : une ligne par ticket, avec le texte à mettre
// dans le QR code. S'ouvre dans Excel (séparateur « ; », accents conservés).
export async function GET(_req: Request, ctx: RouteContext<"/organisateur/evenements/[id]/papier/[batchId]/csv">) {
  const org = await currentOrganizer();
  if (!org) return new Response("Connecte-toi à ton espace organisateur.", { status: 401 });
  const { batchId } = await ctx.params;
  const data = await batchForPrint(batchId, org.id);
  if (!data) return new Response("Lot introuvable.", { status: 404 });

  const { batch, ev, tickets } = data;
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [
    ["numero", "code", "tarif", "prix_fcfa", "evenement", "date", "lieu", "contenu_qr"].map(cell).join(";"),
    ...tickets.map((t) =>
      [serialLabel(t.serial), t.code, batch.tierName, batch.unitPrice, ev.title, ev.start.replace("T", " "), `${ev.venue}, ${ev.city}`, t.token]
        .map(cell)
        .join(";"),
    ),
  ];
  const filename = `tickets-${ev.slug}-${batch.tierName}-${batch.firstSerial}.csv`.toLowerCase().replace(/[^a-z0-9.-]+/g, "-");
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
