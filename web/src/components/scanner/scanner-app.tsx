"use client";

import { AlertTriangle, ArrowLeft, Check, KeyRound, LoaderCircle, LogOut, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { longDate, time } from "@/lib/format";
import { site } from "@/lib/site";
import { checkIn, eventStats, staffLogin, staffLogout, type ScanOutcome } from "@/server/scanner-actions";
import { EASE } from "../providers";
import { Camera } from "./camera";

type EventLite = { slug: string; title: string; start: string; venue: string; city: string };

// Étapes : choisir l'événement → entrer son code d'accès → scanner.
// La session ouverte par le code ne vaut que pour cet événement.
export function ScannerApp({
  sessionEvent,
  events,
}: {
  sessionEvent: string | null;
  events: EventLite[];
}) {
  const [eventSlug, setEventSlug] = useState<string | null>(sessionEvent);
  const [signedIn, setSignedIn] = useState(!!sessionEvent);

  const ev = events.find((e) => e.slug === eventSlug);

  const leave = async () => {
    await staffLogout().catch(() => {});
    setSignedIn(false);
    setEventSlug(null);
  };

  return (
    <div className="mx-auto flex min-h-svh max-w-xl flex-col px-4 pt-5 pb-8">
      <header className="flex items-center justify-between">
        <p className="type-display text-2xl">
          {site.name} <span className="text-gris">contrôle</span>
        </p>
        {signedIn && (
          <button type="button" onClick={leave} className="inline-flex items-center gap-2 text-sm text-gris hover:text-blanc">
            <LogOut className="size-4" aria-hidden />
            Quitter
          </button>
        )}
      </header>

      <div className="flex flex-1 flex-col pt-8">
        {!ev ? (
          <ChooseEvent events={events} onChoose={setEventSlug} />
        ) : !signedIn ? (
          <Login ev={ev} onDone={() => setSignedIn(true)} onBack={() => setEventSlug(null)} />
        ) : (
          <Scan ev={ev} onChangeEvent={leave} onExpired={() => setSignedIn(false)} />
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Login({
  ev,
  onDone,
  onBack,
}: {
  ev: EventLite;
  onDone: () => void;
  onBack: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={async (e) => {
        e.preventDefault();
        setSending(true);
        setError(null);
        try {
          const res = await staffLogin(ev.slug, code);
          if (res.ok) onDone();
          else setError(res.error ?? "Code refusé.");
        } catch {
          setError("Pas de connexion. Vérifie le réseau et réessaie.");
        }
        setSending(false);
      }}
    >
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 self-start text-sm text-gris hover:text-blanc">
        <ArrowLeft className="size-4" aria-hidden />
        Changer d&apos;événement
      </button>
      <span className="mt-6 grid size-14 place-items-center rounded-2xl bg-violet/15 text-violet">
        <KeyRound className="size-6" aria-hidden />
      </span>
      <h1 className="type-display mt-6 text-5xl">Accès équipe</h1>
      <p className="mt-3 text-lg text-gris">
        Entre le code de contrôle de <span className="text-blanc">{ev.title}</span>, donné par l&apos;organisateur.
      </p>

      <label htmlFor="staff-code" className="mt-8 block text-sm font-medium">
        Code d&apos;accès
      </label>
      <input
        id="staff-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        className="mt-2 w-full rounded-2xl border border-ligne bg-surface px-4 py-4 text-center text-2xl tracking-[0.4em] text-blanc outline-none focus:border-violet/70"
        aria-describedby="staff-code-msg"
      />
      <p id="staff-code-msg" className={`mt-2 text-sm ${error ? "text-[#fda4af]" : "text-gris"}`} role={error ? "alert" : undefined}>
        {error ?? ""}
      </p>

      <button
        type="submit"
        disabled={code.length < 6 || sending}
        className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-full bg-violet-fort py-4 font-semibold text-white disabled:opacity-50 sm:mt-8"
      >
        {sending && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
        Commencer le contrôle
      </button>
    </form>
  );
}

function ChooseEvent({ events, onChoose }: { events: EventLite[]; onChoose: (slug: string) => void }) {
  return (
    <div>
      <h1 className="type-display text-5xl">Quel événement ?</h1>
      <p className="mt-3 text-lg text-gris">Choisis l&apos;événement que tu contrôles ce soir.</p>
      <ul className="mt-8 space-y-3">
        {events.map((e) => (
          <li key={e.slug}>
            <button
              type="button"
              onClick={() => onChoose(e.slug)}
              className="w-full rounded-2xl border border-ligne bg-surface p-4 text-left transition-colors hover:border-violet/60"
            >
              <span className="block font-semibold">{e.title}</span>
              <span className="mt-1 block text-sm text-gris">
                {longDate(e.start)}, {time(e.start)}, {e.venue}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */

type Shown = (ScanOutcome & { at: number }) | null;

const TONE = {
  valid: { bg: "bg-[#16a34a]", icon: Check, title: "Entrée validée" },
  already_used: { bg: "bg-[#dc2626]", icon: X, title: "Déjà utilisé" },
  cancelled: { bg: "bg-[#dc2626]", icon: X, title: "Ticket annulé" },
  unknown: { bg: "bg-[#dc2626]", icon: X, title: "Ticket inconnu" },
  wrong_event: { bg: "bg-[#ea580c]", icon: AlertTriangle, title: "Mauvais événement" },
} as const;

function detailOf(o: ScanOutcome) {
  switch (o.result) {
    case "valid":
      return `${o.holder}, ${o.tier}`;
    case "already_used":
      return `Ce ticket est déjà passé${o.usedAt ? ` à ${o.usedAt}` : ""}. ${o.holder}, ${o.tier}.`;
    case "wrong_event":
      return `Ce ticket est pour « ${o.eventTitle} ». Ne pas laisser entrer.`;
    case "cancelled":
      return "Ce ticket a été annulé ou remboursé.";
    default:
      return `Ce code n'existe pas. Vérifie qu'il vient bien de ${site.name}.`;
  }
}

/** Son court (aigu = OK, grave = refus) et vibration, pour travailler sans regarder l'écran */
function feedback(ok: boolean) {
  try {
    navigator.vibrate?.(ok ? 90 : [220, 90, 220]);
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = ok ? 880 : 220;
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (ok ? 0.18 : 0.45));
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.2 : 0.5));
    osc.onended = () => ctx.close();
  } catch {}
}

function Scan({ ev, onChangeEvent, onExpired }: { ev: EventLite; onChangeEvent: () => void; onExpired: () => void }) {
  const [shown, setShown] = useState<Shown>(null);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState("");
  const [stats, setStats] = useState<{ entered: number; issued: number } | null>(null);
  const [netError, setNetError] = useState<string | null>(null);
  const busyRef = useRef(false);

  const refreshStats = useCallback(async () => {
    const s = await eventStats(ev.slug).catch(() => null);
    if (s && !("error" in s)) setStats(s);
  }, [ev.slug]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des compteurs
    refreshStats();
  }, [refreshStats]);

  const submit = useCallback(
    async (value: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setNetError(null);
      try {
        const res = await checkIn({ eventSlug: ev.slug, value });
        if ("error" in res) {
          onExpired();
          return;
        }
        feedback(res.result === "valid");
        setShown({ ...res, at: Date.now() });
        refreshStats();
      } catch {
        setNetError("Pas de réponse du serveur. Vérifie le réseau et rescanne.");
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [ev.slug, onExpired, refreshStats],
  );

  // Le résultat disparaît tout seul : vite si c'est bon, plus lentement sinon
  useEffect(() => {
    if (!shown) return;
    const t = window.setTimeout(() => setShown(null), shown.result === "valid" ? 2000 : 4500);
    return () => window.clearTimeout(t);
  }, [shown]);

  const tone = shown ? TONE[shown.result] : null;

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <button type="button" onClick={onChangeEvent} className="inline-flex items-center gap-1.5 text-sm text-gris hover:text-blanc">
            <ArrowLeft className="size-4" aria-hidden />
            Changer d&apos;événement
          </button>
          <h1 className="mt-2 truncate text-xl font-semibold">{ev.title}</h1>
        </div>
        <div className="shrink-0 text-right" aria-live="polite">
          <p className="type-display text-4xl leading-none">{stats ? stats.entered : "…"}</p>
          <p className="text-xs text-gris">{stats ? `entrées sur ${stats.issued}` : "entrées"}</p>
        </div>
      </div>

      <div className="relative mt-5">
        <Camera onScan={submit} paused={busy || !!shown} />

        {/* Résultat plein cadre */}
        <AnimatePresence>
          {shown && tone && (
            <motion.button
              type="button"
              key={shown.at}
              onClick={() => setShown(null)}
              className={`absolute inset-0 flex flex-col items-center justify-center rounded-[28px] p-8 text-center text-white ${tone.bg}`}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              transition={{ duration: 0.25, ease: EASE }}
              role="alert"
            >
              <motion.span
                className="grid size-20 place-items-center rounded-full bg-white/20"
                initial={{ scale: 0.4 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 18 }}
              >
                <tone.icon className="size-10" aria-hidden />
              </motion.span>
              <p className="type-display mt-5 text-5xl">{tone.title}</p>
              <p className="mt-3 max-w-xs text-lg text-white/90">{detailOf(shown)}</p>
              {"code" in shown && <p className="mt-2 text-sm text-white/70">{shown.code}</p>}
              <p className="mt-6 text-sm text-white/70">Touche pour scanner le suivant</p>
            </motion.button>
          )}
        </AnimatePresence>

        {busy && !shown && (
          <div className="absolute inset-0 grid place-items-center rounded-[28px] bg-nuit/50">
            <LoaderCircle className="size-10 animate-spin" aria-label="Vérification…" />
          </div>
        )}
      </div>

      {netError && (
        <p role="alert" className="mt-4 rounded-2xl bg-[#dc2626]/15 p-3 text-sm text-[#fda4af]">
          {netError}
        </p>
      )}

      {/* Saisie manuelle si le QR est abîmé ou illisible */}
      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (manual.trim()) {
            submit(manual.trim());
            setManual("");
          }
        }}
      >
        <label htmlFor="manual-code" className="sr-only">
          Code du ticket
        </label>
        <input
          id="manual-code"
          value={manual}
          onChange={(e) => setManual(e.target.value.toUpperCase())}
          placeholder="Ou tape le code imprimé sous le QR"
          autoCapitalize="characters"
          className="min-w-0 flex-1 rounded-full border border-ligne bg-surface px-5 py-3.5 text-base text-blanc outline-none placeholder:text-gris/70 focus:border-violet/70"
        />
        <button type="submit" disabled={!manual.trim() || busy} className="rounded-full bg-blanc px-5 font-semibold text-nuit disabled:opacity-50">
          Vérifier
        </button>
      </form>
    </div>
  );
}
