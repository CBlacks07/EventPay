"use client";

import { motion, useInView } from "motion/react";
import { useRef, type ElementType, type ReactNode } from "react";
import { EASE } from "./providers";

const VIEW = { once: true, margin: "0px 0px -12% 0px" } as const;

/**
 * Titre révélé ligne par ligne : chaque ligne monte depuis un masque.
 * C'est le geste d'apparition commun à toutes les sections.
 */
export function RevealLines({
  lines,
  as: Tag = "h2",
  className,
  delay = 0,
  play,
}: {
  lines: string[];
  as?: ElementType;
  className?: string;
  delay?: number;
  /** Force le déclenchement (sinon : quand le titre entre dans l'écran) */
  play?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, VIEW);
  const go = play ?? inView;

  return (
    <Tag ref={ref} className={className}>
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden pb-[0.1em] -mb-[0.1em]">
          <motion.span
            className="block"
            initial={{ y: "108%" }}
            animate={go ? { y: "0%" } : undefined}
            transition={{ duration: 0.95, ease: EASE, delay: delay + i * 0.09 }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}

/** Apparition douce d'un bloc quand il entre dans l'écran */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 28,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, VIEW);
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y }}
      animate={inView ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.8, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}
