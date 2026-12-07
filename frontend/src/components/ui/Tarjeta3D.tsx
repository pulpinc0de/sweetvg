"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";

/** Cuánto se inclina la tarjeta (grados) cuando el puntero está en un borde. */
const INCLINACION_MAXIMA = 11;

/**
 * Una tarjeta "3D": sigue al mouse inclinándose hacia donde apunta, con un brillo que acompaña al
 * puntero. Solo reacciona al mouse (no al toque) y se queda quieta si la persona pidió "reducir
 * movimiento". El contenido no cambia: es solo un envoltorio visual.
 */
export function Tarjeta3D({ children, className = "" }: { children: ReactNode; className?: string }) {
  const tarjeta = useRef<HTMLDivElement>(null);

  const seguir = (evento: PointerEvent<HTMLDivElement>) => {
    const el = tarjeta.current;
    if (!el || evento.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const caja = el.getBoundingClientRect();
    const x = (evento.clientX - caja.left) / caja.width;
    const y = (evento.clientY - caja.top) / caja.height;
    el.style.setProperty("--rx", `${((0.5 - y) * 2 * INCLINACION_MAXIMA).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${((x - 0.5) * 2 * INCLINACION_MAXIMA).toFixed(2)}deg`);
    el.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
    el.dataset.activa = "true";
  };

  const soltar = () => {
    const el = tarjeta.current;
    if (!el) return;
    for (const variable of ["--rx", "--ry", "--gx", "--gy"]) el.style.removeProperty(variable);
    delete el.dataset.activa;
  };

  return (
    <div ref={tarjeta} onPointerMove={seguir} onPointerLeave={soltar} className={`tarjeta-3d ${className}`}>
      {children}
      <span aria-hidden="true" className="tarjeta-3d-brillo" />
    </div>
  );
}
