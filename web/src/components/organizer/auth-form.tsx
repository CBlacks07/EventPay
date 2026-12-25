"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn, signUp } from "@/server/organizer-actions";

const input =
  "mt-2 w-full rounded-2xl border border-ligne bg-surface px-4 py-3.5 text-base text-blanc outline-none placeholder:text-gris/70 focus:border-violet/70";

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const res = mode === "signin" ? await signIn(form) : await signUp(form);
      if (res.ok) {
        router.push("/organisateur");
        router.refresh();
        return;
      }
      setError(res.error);
    } catch {
      setError("Pas de connexion. Vérifie le réseau et réessaie.");
    }
    setSending(false);
  };

  return (
    <div className="mx-auto max-w-md">
      <h1 className="type-display text-[clamp(2.75rem,7vw,4.5rem)]">
        {mode === "signin" ? "Content de te revoir" : "Vends tes tickets ici"}
      </h1>
      <p className="mt-3 text-lg text-gris">
        {mode === "signin"
          ? "Connecte-toi pour gérer tes événements, tes ventes et ton équipe."
          : "Crée ton compte organisateur. Publier un événement ne coûte rien."}
      </p>

      <div role="tablist" className="mt-8 grid grid-cols-2 gap-1 rounded-full border border-ligne p-1">
        {(["signin", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className={`rounded-full py-2.5 text-sm font-semibold transition-colors ${mode === m ? "bg-blanc text-nuit" : "text-blanc/70 hover:text-blanc"}`}
          >
            {m === "signin" ? "Se connecter" : "Créer un compte"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        {mode === "signup" && (
          <label className="block text-sm font-medium">
            Nom de ta structure (ou ton nom)
            <input className={input} value={form.name} onChange={set("name")} autoComplete="organization" placeholder="Lomé Nights" />
          </label>
        )}
        <label className="block text-sm font-medium">
          Email
          <input className={input} type="email" value={form.email} onChange={set("email")} autoComplete="email" placeholder="contact@exemple.com" />
        </label>
        {mode === "signup" && (
          <label className="block text-sm font-medium">
            Téléphone <span className="font-normal text-gris">(facultatif, 8 chiffres)</span>
            <input
              className={input}
              inputMode="numeric"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 8) })}
              autoComplete="tel-national"
              placeholder="90123456"
            />
          </label>
        )}
        <label className="block text-sm font-medium">
          Mot de passe
          <input
            className={input}
            type="password"
            value={form.password}
            onChange={set("password")}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            placeholder={mode === "signup" ? "8 caractères minimum" : undefined}
          />
        </label>

        {error && (
          <p role="alert" className="rounded-2xl border border-[#fb7185]/40 bg-[#fb7185]/10 p-4 text-sm text-[#fda4af]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={sending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-violet-fort py-4 font-semibold text-white hover:bg-violet disabled:opacity-70"
        >
          {sending && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
          {mode === "signin" ? "Se connecter" : "Créer mon compte"}
        </button>
      </form>
    </div>
  );
}
