"use client";

import { Check, Link2, MessageCircle, Share2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

export function ShareButtons({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  // Partage natif (menu de partage du téléphone) quand le navigateur le propose
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);

  const whatsapp = () => {
    const text = `${title} 👉 ${window.location.href}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Presse-papiers indisponible (ex. page non sécurisée) : on ne fait rien
    }
  };

  return (
    <div className="grid grid-cols-2 gap-2">
      {canShare && (
        <button
          type="button"
          onClick={() => navigator.share({ title, url: window.location.href }).catch(() => {})}
          className="col-span-2 flex items-center justify-center gap-2 rounded-full bg-blanc py-3 text-sm font-semibold text-nuit transition-transform active:scale-[0.98]"
        >
          <Share2 className="size-4" aria-hidden />
          Partager…
        </button>
      )}
      <button
        type="button"
        onClick={whatsapp}
        className="flex items-center justify-center gap-2 rounded-full border border-ligne py-3 text-sm font-semibold transition-colors duration-300 hover:border-blanc/30"
      >
        <MessageCircle className="size-4" aria-hidden />
        WhatsApp
      </button>
      <button
        type="button"
        onClick={copy}
        className="relative flex items-center justify-center gap-2 overflow-hidden rounded-full border border-ligne py-3 text-sm font-semibold transition-colors duration-300 hover:border-blanc/30"
        aria-live="polite"
      >
        <AnimatePresence mode="wait" initial={false}>
          {copied ? (
            <motion.span
              key="ok"
              className="flex items-center gap-2 text-cyan"
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <Check className="size-4" aria-hidden />
              Lien copié
            </motion.span>
          ) : (
            <motion.span
              key="copy"
              className="flex items-center gap-2"
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <Link2 className="size-4" aria-hidden />
              Copier le lien
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    </div>
  );
}
