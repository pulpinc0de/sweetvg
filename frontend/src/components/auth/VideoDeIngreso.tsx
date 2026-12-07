"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * El video decorativo del costado de las pantallas de ingreso. Arranca solo, sin sonido y en
 * bucle; si la persona pidió "reducir movimiento" queda detenido, y siempre se puede pausar o
 * reproducir con el botón. En pantallas angostas no se muestra.
 */
export function VideoDeIngreso() {
  const video = useRef<HTMLVideoElement>(null);
  const [reproduciendo, setReproduciendo] = useState(true);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) video.current?.pause();
  }, []);

  const alternar = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => undefined);
    else el.pause();
  };

  return (
    <div className="relative hidden bg-bosque md:block">
      <video
        ref={video}
        src="/login.mp4"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        onPlay={() => setReproduciendo(true)}
        onPause={() => setReproduciendo(false)}
        className="absolute inset-0 size-full object-cover"
      />
      <button
        type="button"
        onClick={alternar}
        aria-label={reproduciendo ? "Pausar el video" : "Reproducir el video"}
        className="absolute right-3 bottom-3 inline-flex size-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {reproduciendo ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
      </button>
    </div>
  );
}
