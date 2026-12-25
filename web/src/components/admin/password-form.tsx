"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { changeAdminPassword } from "@/server/admin-actions";

const input =
  "mt-2 w-full rounded-2xl border border-ligne bg-surface px-4 py-3.5 text-base text-blanc outline-none placeholder:text-gris/70 focus:border-violet/70";

export function AdminPasswordForm() {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <form
      className="max-w-md space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setSending(true);
        setMsg(null);
        try {
          const res = await changeAdminPassword(form);
          if (res.ok) {
            setForm({ current: "", next: "", confirm: "" });
            setMsg({ ok: true, text: "Mot de passe changé. Les autres appareils connectés ont été déconnectés." });
          } else setMsg({ ok: false, text: res.error });
        } catch {
          setMsg({ ok: false, text: "Pas de connexion. Réessaie." });
        }
        setSending(false);
      }}
    >
      <label className="block text-sm font-medium">
        Mot de passe actuel
        <input className={input} type="password" autoComplete="current-password" value={form.current} onChange={set("current")} />
      </label>
      <label className="block text-sm font-medium">
        Nouveau mot de passe <span className="font-normal text-gris">(12 caractères minimum)</span>
        <input className={input} type="password" autoComplete="new-password" value={form.next} onChange={set("next")} />
      </label>
      <label className="block text-sm font-medium">
        Confirme le nouveau mot de passe
        <input className={input} type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
      </label>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-cyan" : "text-[#fda4af]"}`}>
          {msg.text}
        </p>
      )}
      <button
        type="submit"
        disabled={sending}
        className="inline-flex items-center gap-2 rounded-full bg-violet-fort px-6 py-3.5 font-semibold text-white hover:bg-violet disabled:opacity-70"
      >
        {sending && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
        Changer le mot de passe
      </button>
    </form>
  );
}
