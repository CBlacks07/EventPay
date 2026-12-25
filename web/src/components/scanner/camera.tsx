"use client";

import jsQR from "jsqr";
import { useEffect, useRef, useState } from "react";

// Détecteur natif (Chrome Android notamment) ; sinon on décode avec jsQR
type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => Detector;
  }
}

const SAME_CODE_COOLDOWN = 3500; // ms : on ignore le même QR resté devant la caméra

export function Camera({ onScan, paused }: { onScan: (value: string) => void; paused: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pausedRef = useRef(paused);
  const onScanRef = useRef(onScan);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    onScanRef.current = onScan;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    let last = { value: "", at: 0 };
    let lastTick = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const detector = window.BarcodeDetector ? new window.BarcodeDetector({ formats: ["qr_code"] }) : null;

    const found = (value: string) => {
      const now = performance.now();
      if (value === last.value && now - last.at < SAME_CODE_COOLDOWN) return;
      last = { value, at: now };
      onScanRef.current(value);
    };

    const tick = async (t: number) => {
      if (stopped) return;
      const video = videoRef.current;
      // ~8 analyses par seconde suffisent et ménagent la batterie
      if (video && !pausedRef.current && video.readyState >= 2 && t - lastTick > 120) {
        lastTick = t;
        try {
          if (detector) {
            const codes = await detector.detect(video);
            if (codes[0]?.rawValue) found(codes[0].rawValue);
          } else if (ctx) {
            const w = Math.min(640, video.videoWidth);
            const h = Math.round((video.videoHeight / video.videoWidth) * w);
            canvas.width = w;
            canvas.height = h;
            ctx.drawImage(video, 0, 0, w, h);
            const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
            if (code?.data) found(code.data);
          }
        } catch {
          // image illisible ponctuellement : on continue
        }
      }
      raf = requestAnimationFrame(tick);
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (stopped) return stream.getTracks().forEach((tr) => tr.stop());
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        raf = requestAnimationFrame(tick);
      } catch (e) {
        const name = (e as DOMException)?.name;
        setError(
          name === "NotAllowedError"
            ? "La caméra est bloquée. Autorise-la dans les réglages du navigateur, ou tape le code du ticket en dessous."
            : "Aucune caméra disponible sur cet appareil. Tu peux taper le code du ticket en dessous.",
        );
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  return (
    <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[28px] bg-black sm:aspect-[4/3]">
      <video ref={videoRef} className="absolute inset-0 size-full object-cover" playsInline muted />
      {error ? (
        <div className="absolute inset-0 grid place-items-center p-8 text-center">
          <p className="max-w-xs text-blanc/85">{error}</p>
        </div>
      ) : (
        // Cadre de visée
        <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
          <div className="relative size-[62%] max-w-72">
            {["top-0 left-0 border-t-4 border-l-4 rounded-tl-3xl", "top-0 right-0 border-t-4 border-r-4 rounded-tr-3xl", "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-3xl", "bottom-0 right-0 border-b-4 border-r-4 rounded-br-3xl"].map((c) => (
              <span key={c} className={`absolute size-12 border-blanc ${c}`} />
            ))}
            {!paused && <span className="absolute inset-x-4 top-1/2 h-0.5 animate-pulse bg-cyan/80" />}
          </div>
        </div>
      )}
    </div>
  );
}
