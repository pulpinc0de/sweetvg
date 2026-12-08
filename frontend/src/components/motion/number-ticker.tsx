// Adaptado de beUI (beui.dev/components/motion/number/ticker), licencia MIT: LICENCIA-beUI.txt.
"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const SALIDA_SUAVE = [0.16, 1, 0.3, 1] as const;
const ALTO_EM = 1.1;
const DIGITOS = Array.from({ length: 10 }, (_, n) => n);

// Lo que gira se dibuja con CSS: así el texto de la página es solo el número, una vez.
const DIBUJADO = "before:content-[attr(data-n)]";

interface Props {
  valor: number;
  /** Cómo se escribe el número (por ejemplo, como precio). */
  formatear?: (valor: number) => string;
  /** Segundos que tarda en girar cada cifra. */
  duracion?: number;
  className?: string;
}

/** Un número cuyas cifras giran hasta el valor nuevo cuando cambia. Los lectores de pantalla oyen solo el valor. */
export function NumberTicker({ valor, formatear = String, duracion = 0.6, className }: Props) {
  const texto = formatear(valor);
  const caracteres = texto.split("");
  // La demora escalonada es solo para la entrada: en los cambios se sentiría como lentitud.
  const [entro, setEntro] = useState(false);
  useEffect(() => {
    const espera = window.setTimeout(() => setEntro(true), duracion * 1000);
    return () => window.clearTimeout(espera);
  }, [duracion]);

  return (
    <span className={cn("inline-flex items-baseline tabular-nums", className)}>
      <span className="sr-only">{texto}</span>
      <span aria-hidden="true" className="inline-flex items-baseline">
        {caracteres.map((caracter, i) => {
          // La clave cuenta desde la derecha: la unidad sigue siendo la unidad aunque el número crezca.
          const clave = caracteres.length - 1 - i;
          return /\d/.test(caracter) ? (
            <Cifra key={clave} cifra={Number(caracter)} demora={entro ? 0 : i * 0.04} duracion={duracion} />
          ) : (
            <span key={clave} data-n={caracter} className={cn("inline-block whitespace-pre", DIBUJADO)} />
          );
        })}
      </span>
    </span>
  );
}

function Cifra({ cifra, demora, duracion }: { cifra: number; demora: number; duracion: number }) {
  const sinMovimiento = useReducedMotion();

  return (
    <span
      className="relative inline-block text-center [clip-path:inset(0)]"
      style={{ height: `${ALTO_EM}em`, lineHeight: `${ALTO_EM}em`, width: "1ch" }}
    >
      {/* Invisible y en su lugar: alinea la cifra con el texto de al lado. */}
      <span data-n={cifra} className={cn("invisible", DIBUJADO)} />
      <motion.span
        initial={{ y: 0 }}
        animate={{ y: `-${cifra * ALTO_EM}em` }}
        transition={sinMovimiento ? { duration: 0 } : { duration: duracion, delay: demora, ease: SALIDA_SUAVE }}
        className="absolute inset-x-0 top-0 flex flex-col items-center"
      >
        {DIGITOS.map((n) => (
          <span key={n} data-n={n} className={cn("flex h-[1.1em] items-center justify-center leading-none", DIBUJADO)} />
        ))}
      </motion.span>
    </span>
  );
}
