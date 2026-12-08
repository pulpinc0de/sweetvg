"use client";

// Adaptado de beUI (beui.dev/micro-interactions/star-rating), licencia MIT: ver LICENCIA-beUI.txt.
// Con la paleta de SweetVG, en español y sin sonidos.

import { Star } from "lucide-react";
import { animate, motion, useReducedMotion } from "motion/react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const SALIDA = [0.16, 1, 0.3, 1] as const;
const RESORTE = { type: "spring", stiffness: 500, damping: 30, mass: 0.6 } as const;
// Un paso por estrella: la calificación nueva recorre la fila como una ola.
const ESCALON = 0.06;

/** Seis chispas alrededor de la estrella elegida, alternando cerca y lejos. */
const CHISPAS = Array.from({ length: 6 }, (_, i) => {
  const angulo = (i / 6) * Math.PI * 2 - Math.PI / 2;
  const distancia = i % 2 === 0 ? 1 : 0.72;
  return { id: i, x: Math.cos(angulo) * distancia, y: Math.sin(angulo) * distancia };
});

interface Props {
  /** Estrellas elegidas; 0 si no hay ninguna. */
  value: number;
  onValueChange: (valor: number) => void;
  /** Tamaño de cada estrella, en píxeles. */
  size?: number;
  max?: number;
  /** Cómo se anuncia el grupo a un lector de pantalla. */
  etiqueta: string;
  describirPor?: string;
}

/**
 * Calificación con estrellas (un grupo de opciones). Al elegir, las estrellas se llenan una tras otra
 * y la elegida salta con chispas. Al pasar el mouse se ve cómo quedaría.
 */
export function StarRating({ value, onValueChange, size = 28, max = 5, etiqueta, describirPor }: Props) {
  const sinMovimiento = Boolean(useReducedMotion());
  const [encima, setEncima] = useState<number | null>(null);
  // La última elección: sirve para la ola, el salto y las chispas.
  const [jugada, setJugada] = useState<{ desde: number; hasta: number; id: number } | null>(null);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const mostrado = encima ?? value;

  useEffect(() => {
    if (!jugada || sinMovimiento) return;
    const cara = botones.current[jugada.hasta - 1]?.querySelector("[data-estrella]");
    const espera = Math.max(0, jugada.hasta - jugada.desde - 1) * ESCALON;
    if (cara) animate(cara, { scale: [0.6, 1], rotate: [-20, 0] }, { ...RESORTE, delay: espera });
  }, [jugada, sinMovimiento]);

  const retraso = (estrella: number) =>
    !sinMovimiento && jugada && estrella > jugada.desde && estrella <= jugada.hasta
      ? (estrella - jugada.desde - 1) * ESCALON
      : 0;

  function elegir(estrella: number) {
    setJugada((anterior) => ({ desde: encima ? 0 : value, hasta: estrella, id: (anterior?.id ?? 0) + 1 }));
    onValueChange(estrella);
  }

  function conTeclado(e: KeyboardEvent<HTMLButtonElement>, estrella: number) {
    const destinos: Record<string, number> = {
      ArrowRight: estrella + 1,
      ArrowUp: estrella + 1,
      ArrowLeft: estrella - 1,
      ArrowDown: estrella - 1,
      Home: 1,
      End: max,
    };
    const destino = destinos[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    const siguiente = Math.max(1, Math.min(max, destino));
    botones.current[siguiente - 1]?.focus();
    elegir(siguiente);
  }

  return (
    <div
      role="radiogroup"
      aria-label={etiqueta}
      aria-describedby={describirPor}
      onPointerLeave={() => setEncima(null)}
      className="inline-flex items-center"
    >
      {Array.from({ length: max }, (_, i) => {
        const estrella = i + 1;
        const llena = estrella <= mostrado;
        return (
          <button
            key={estrella}
            ref={(nodo) => {
              botones.current[i] = nodo;
            }}
            type="button"
            role="radio"
            aria-checked={estrella === value}
            aria-label={`${estrella} de ${max} estrellas`}
            tabIndex={estrella === Math.max(1, value) ? 0 : -1}
            onClick={() => elegir(estrella)}
            onKeyDown={(e) => conTeclado(e, estrella)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setEncima(estrella)}
            className="relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md disabled:cursor-default disabled:opacity-50"
          >
            {jugada?.hasta === estrella && !sinMovimiento && (
              <span key={jugada.id} aria-hidden="true" className="pointer-events-none absolute inset-0">
                {CHISPAS.map((chispa) => (
                  <motion.span
                    key={chispa.id}
                    className="absolute top-1/2 left-1/2 size-1 rounded-full bg-rosado-fuerte"
                    style={{ translate: "-50% -50%" }}
                    initial={{ opacity: 0, x: 0, y: 0 }}
                    animate={{ opacity: [0, 1, 0], x: chispa.x * size, y: chispa.y * size }}
                    transition={{ duration: 0.45, ease: SALIDA, delay: retraso(estrella) + 0.05 }}
                  />
                ))}
              </span>
            )}
            <span aria-hidden="true" data-estrella="" className="relative inline-flex">
              <Star style={{ width: size, height: size }} className="fill-muted text-input" />
              {/* El relleno nace del centro de la estrella. */}
              <motion.span
                className="absolute inset-0 inline-flex"
                initial={false}
                animate={{ clipPath: llena ? "circle(75% at 50% 55%)" : "circle(0% at 50% 55%)" }}
                transition={sinMovimiento ? { duration: 0 } : { duration: 0.25, ease: SALIDA, delay: retraso(estrella) }}
              >
                <Star
                  style={{ width: size, height: size }}
                  className={cn("fill-current", encima !== null && encima !== value ? "text-rosado" : "text-terracotta")}
                />
              </motion.span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
