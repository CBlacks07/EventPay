"use client";

import { Check, LoaderCircle, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { filters } from "@/data/events";
import { gallery } from "@/lib/gallery";
import { site } from "@/lib/site";
import { saveEvent, type EventInput } from "@/server/organizer-actions";

type TierDraft = { key: string; id?: string; name: string; detail: string; price: string; capacity: string; sold: number };

export type EventFormValues = Omit<EventInput, "tiers"> & {
  tiers: { id?: string; name: string; detail: string; price: number; capacity: number | null; sold: number }[];
};

const empty: EventFormValues = {
  title: "",
  category: "concerts",
  date: "",
  time: "20:00",
  venue: "",
  city: "Lomé",
  image: gallery[0].src,
  about: "",
  program: "",
  adultsOnly: false,
  tiers: [{ name: "Standard", detail: "Accès à l'événement", price: 3000, capacity: 300, sold: 0 }],
};

const field =
  "mt-2 w-full rounded-2xl border border-ligne bg-surface px-4 py-3.5 text-base text-blanc outline-none placeholder:text-gris/70 focus:border-violet/70";
const categories = filters.filter((f) => f.id !== "tout" && f.id !== "gratuit");
let keySeq = 0;
const newKey = () => `t${++keySeq}`;

export function EventForm({ eventId = null, initial = empty }: { eventId?: string | null; initial?: EventFormValues }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [tiers, setTiers] = useState<TierDraft[]>(() =>
    initial.tiers.map((t) => ({
      key: newKey(),
      id: t.id,
      name: t.name,
      detail: t.detail,
      price: String(t.price),
      capacity: t.capacity === null ? "" : String(t.capacity),
      sold: t.sold,
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof EventFormValues>(k: K, value: EventFormValues[K]) => {
    setSaved(false);
    setV((old) => ({ ...old, [k]: value }));
  };
  const setTier = (key: string, patch: Partial<TierDraft>) => {
    setSaved(false);
    setTiers((list) => list.map((t) => (t.key === key ? { ...t, ...patch } : t)));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await saveEvent(eventId, {
        ...v,
        tiers: tiers.map((t) => ({
          id: t.id,
          name: t.name,
          detail: t.detail,
          price: Number(t.price || 0),
          capacity: t.capacity.trim() === "" ? null : Number(t.capacity),
        })),
      });
      if (!res.ok) {
        setError(res.error);
      } else if (!eventId) {
        router.push(`/organisateur/evenements/${res.eventId}`);
        return;
      } else {
        setSaved(true);
        router.refresh();
      }
    } catch {
      setError("Pas de connexion. Vérifie le réseau et réessaie.");
    }
    setSaving(false);
  };

  return (
    <form onSubmit={submit} className="space-y-12" noValidate>
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">L&apos;essentiel</h2>
        <label className="block text-sm font-medium">
          Nom de l&apos;événement
          <input className={field} value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="Afro Night Vol. 8" maxLength={90} />
        </label>
        <div className="grid gap-5 sm:grid-cols-3">
          <label className="block text-sm font-medium">
            Catégorie
            <select className={field} value={v.category} onChange={(e) => set("category", e.target.value as EventFormValues["category"])}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Date
            <input className={field} type="date" value={v.date} onChange={(e) => set("date", e.target.value)} />
          </label>
          <label className="block text-sm font-medium">
            Heure de début
            <input className={field} type="time" value={v.time} onChange={(e) => set("time", e.target.value)} />
          </label>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Lieu
            <input className={field} value={v.venue} onChange={(e) => set("venue", e.target.value)} placeholder="Le Patio" maxLength={80} />
          </label>
          <label className="block text-sm font-medium">
            Ville
            <input className={field} list="villes" value={v.city} onChange={(e) => set("city", e.target.value)} maxLength={40} />
            <datalist id="villes">
              {site.cities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">L&apos;affiche</h2>
        <p className="mt-1 text-sm text-gris">Choisis une image en attendant l&apos;envoi de ta propre affiche (bientôt).</p>
        <div role="radiogroup" aria-label="Affiche" className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
          {gallery.map((g) => {
            const on = v.image === g.src;
            return (
              <button
                key={g.src}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={g.label}
                onClick={() => set("image", g.src)}
                className={`relative aspect-[4/5] overflow-hidden rounded-2xl border-2 transition-all ${on ? "border-violet" : "border-transparent opacity-70 hover:opacity-100"}`}
              >
                <Image src={g.src} alt="" fill sizes="140px" className="object-cover" />
                {on && (
                  <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-violet text-white">
                    <Check className="size-4" aria-hidden />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="text-xl font-semibold">La présentation</h2>
        <label className="block text-sm font-medium">
          C&apos;est quoi ? <span className="font-normal text-gris">(ce que les gens liront en premier)</span>
          <textarea
            className={`${field} min-h-32`}
            value={v.about}
            onChange={(e) => set("about", e.target.value)}
            maxLength={1500}
            placeholder="Le rendez-vous afro du premier vendredi du mois…"
          />
        </label>
        <label className="block text-sm font-medium">
          Au programme <span className="font-normal text-gris">(une ligne par artiste ou moment)</span>
          <textarea
            className={`${field} min-h-28`}
            value={v.program}
            onChange={(e) => set("program", e.target.value)}
            maxLength={1500}
            placeholder={"22h : DJ Afi\nMinuit : invité surprise"}
          />
        </label>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={v.adultsOnly} onChange={(e) => set("adultsOnly", e.target.checked)} className="size-5 accent-violet" />
          Réservé aux 18 ans et plus
        </label>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Les tarifs</h2>
        <p className="mt-1 text-sm text-gris">Mets 0 pour une entrée gratuite. Laisse les places vides pour ne pas limiter.</p>
        <ul className="mt-4 space-y-3">
          {tiers.map((t) => (
            <li key={t.key} className="rounded-[22px] border border-ligne bg-surface p-4">
              <div className="grid gap-3 sm:grid-cols-[1.2fr_1.6fr_0.9fr_0.8fr_auto] sm:items-end">
                <label className="block text-sm font-medium">
                  Nom
                  <input
                    className={field}
                    value={t.name}
                    onChange={(e) => setTier(t.key, { name: e.target.value })}
                    disabled={t.sold > 0}
                    title={t.sold > 0 ? "Déjà vendu : le nom ne peut plus changer" : undefined}
                    maxLength={40}
                  />
                </label>
                <label className="block text-sm font-medium">
                  Ce qui est inclus
                  <input className={field} value={t.detail} onChange={(e) => setTier(t.key, { detail: e.target.value })} maxLength={80} />
                </label>
                <label className="block text-sm font-medium">
                  Prix (FCFA)
                  <input
                    className={field}
                    inputMode="numeric"
                    value={t.price}
                    onChange={(e) => setTier(t.key, { price: e.target.value.replace(/\D/g, "") })}
                  />
                </label>
                <label className="block text-sm font-medium">
                  Places
                  <input
                    className={field}
                    inputMode="numeric"
                    value={t.capacity}
                    onChange={(e) => setTier(t.key, { capacity: e.target.value.replace(/\D/g, "") })}
                    placeholder="Illimité"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setTiers((list) => list.filter((x) => x.key !== t.key))}
                  disabled={tiers.length === 1 || t.sold > 0}
                  aria-label={`Supprimer le tarif ${t.name}`}
                  className="grid size-12 place-items-center rounded-2xl border border-ligne text-gris hover:border-[#fb7185]/60 hover:text-[#fda4af] disabled:opacity-30"
                >
                  <Trash2 className="size-5" aria-hidden />
                </button>
              </div>
              {t.sold > 0 && <p className="mt-2 text-sm text-gris">{t.sold} déjà vendus</p>}
            </li>
          ))}
        </ul>
        {tiers.length < 6 && (
          <button
            type="button"
            onClick={() => setTiers((list) => [...list, { key: newKey(), name: "", detail: "", price: "", capacity: "", sold: 0 }])}
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-ligne px-5 py-3 text-sm font-semibold hover:border-blanc/30"
          >
            <Plus className="size-4" aria-hidden />
            Ajouter un tarif
          </button>
        )}
      </section>

      <div className="sticky bottom-0 -mx-4 border-t border-ligne bg-nuit/90 px-4 py-4 backdrop-blur-xl sm:mx-0 sm:rounded-[22px] sm:border">
        {error && (
          <p role="alert" className="mb-3 text-sm text-[#fda4af]">
            {error}
          </p>
        )}
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-gris" aria-live="polite">
            {saved ? "Modifications enregistrées." : eventId ? "Les changements s'appliquent dès l'enregistrement." : "Il sera créé en brouillon : personne ne le voit avant que tu le mettes en ligne."}
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-violet-fort px-6 py-3.5 font-semibold text-white hover:bg-violet disabled:opacity-70"
          >
            {saving && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
            {eventId ? "Enregistrer" : "Créer l'événement"}
          </button>
        </div>
      </div>
    </form>
  );
}
