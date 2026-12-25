"use client";

import { KeyRound, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminSignIn, resetOrganizerPassword } from "@/server/admin-actions";

const input =
  "mt-2 w-full rounded-2xl border border-ligne bg-surface px-4 py-3.5 text-base text-blanc outline-none placeholder:text-gris/70 focus:border-violet/70";

export function AdminLoginForm() {
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  return (
    <form
      className="mx-auto max-w-md space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setSending(true);
        setError(null);
        try {
          const res = await adminSignIn(form);
          if (res.ok) {
            router.push("/admin");
            router.refresh();
            return;
          }
          setError(res.error);
        } catch {
          setError("Pas de connexion. Vérifie le réseau et réessaie.");
        }
        setSending(false);
      }}
    >
      <h1 className="type-display text-5xl">Accès équipe</h1>
      <p className="text-gris">Réservé à l&apos;équipe de la plateforme.</p>
      <label className="block text-sm font-medium">
        Email
        <input className={input} type="email" autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </label>
      <label className="block text-sm font-medium">
        Mot de passe
        <input
          className={input}
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-[#fda4af]">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={sending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-violet-fort py-4 font-semibold text-white hover:bg-violet disabled:opacity-70"
      >
        {sending && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
        Se connecter
      </button>
    </form>
  );
}

/** Génère un mot de passe provisoire pour un organisateur, affiché une seule fois */
export function ResetPasswordButton({ organizerId }: { organizerId: string }) {
  const [password, setPassword] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (password)
    return (
      <p className="rounded-2xl bg-cyan/10 px-4 py-2 text-sm text-cyan">
        Mot de passe provisoire : <span className="font-mono font-semibold">{password}</span>
        <br />À transmettre à l&apos;organisateur. Il ne sera plus affiché.
      </p>
    );

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await resetOrganizerPassword(organizerId).catch(() => ({ ok: false as const }));
        if (res.ok) setPassword(res.password);
        setBusy(false);
      }}
      className="inline-flex items-center gap-2 rounded-full border border-ligne px-4 py-2 text-sm font-semibold hover:border-blanc/30 disabled:opacity-60"
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <KeyRound className="size-4" aria-hidden />}
      Nouveau mot de passe
    </button>
  );
}
