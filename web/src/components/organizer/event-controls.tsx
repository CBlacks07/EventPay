"use client";

import { Check, Copy, KeyRound, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { regenerateStaffCode, setPublished } from "@/server/organizer-actions";

export function PublishToggle({ eventId, published }: { eventId: string; published: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async () => {
    setBusy(true);
    setError(null);
    const res = await setPublished(eventId, !published).catch(() => ({ ok: false as const, error: "Pas de connexion." }));
    if (!res.ok) setError(res.error);
    router.refresh();
    setBusy(false);
  };

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        className={`inline-flex items-center gap-2 rounded-full px-6 py-3.5 font-semibold disabled:opacity-70 ${
          published ? "border border-ligne hover:border-blanc/30" : "bg-violet-fort text-white hover:bg-violet"
        }`}
      >
        {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
        {published ? "Retirer de la vente" : "Mettre en ligne"}
      </button>
      {error && <p className="mt-2 text-sm text-[#fda4af]">{error}</p>}
    </div>
  );
}

export function StaffCodeBox({ eventId, hasCode }: { eventId: string; hasCode: boolean }) {
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = async () => {
    setBusy(true);
    setError(null);
    const res = await regenerateStaffCode(eventId).catch(() => ({ ok: false as const, error: "Pas de connexion." }));
    if (res.ok) setCode(res.code);
    else setError(res.error);
    setBusy(false);
  };

  return (
    <div className="rounded-[22px] border border-ligne bg-surface p-6">
      <div className="flex items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-violet/15 text-violet">
          <KeyRound className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">Code de ton équipe de contrôle</h2>
          <p className="mt-1 text-sm text-gris">
            Tes agents ouvrent <span className="text-blanc">/scanner</span> sur leur téléphone, choisissent l&apos;événement et tapent ce code.
          </p>

          {code ? (
            <div className="mt-5">
              <p className="type-display text-5xl tracking-[0.2em]">{code}</p>
              <p className="mt-2 text-sm text-cyan">Note-le maintenant : pour ta sécurité, il ne sera plus affiché.</p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(code);
                    setCopied(true);
                  } catch {}
                }}
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-ligne px-4 py-2 text-sm hover:border-blanc/30"
              >
                {copied ? <Check className="size-4 text-cyan" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied ? "Copié" : "Copier le code"}
              </button>
            </div>
          ) : (
            <p className="mt-4 text-sm">
              {hasCode ? "Un code existe déjà. En créer un nouveau déconnecte les agents qui utilisent l'ancien." : "Aucun code pour l'instant."}
            </p>
          )}

          {error && <p className="mt-3 text-sm text-[#fda4af]">{error}</p>}
          <button
            type="button"
            onClick={generate}
            disabled={busy}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-blanc px-5 py-3 text-sm font-semibold text-nuit disabled:opacity-70"
          >
            {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            {hasCode || code ? "Créer un nouveau code" : "Créer le code"}
          </button>
        </div>
      </div>
    </div>
  );
}
