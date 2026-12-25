import { listPublishedEvents } from "@/server/catalog";

// Catalogue public (mis en cache) pour la recherche instantanée du menu
export async function GET() {
  const events = await listPublishedEvents();
  return Response.json(events);
}
