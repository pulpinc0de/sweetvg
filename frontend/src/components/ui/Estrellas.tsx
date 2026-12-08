"use client";

import { useId } from "react";
import { StarRating } from "@/components/motion/star-rating";

const MAXIMO = 5;


interface SelectorProps {
  etiqueta: string;
  /** Las estrellas elegidas, o null si todavía no se eligió. */
  valor: number | null;
  alCambiar: (valor: number) => void;
  /** El error que devuelve el servidor para este campo. */
  error?: string;
  deshabilitado?: boolean;
}

/**
 * Elegir de 1 a 5 estrellas. Es un grupo de opciones: con el teclado se recorre con las flechas
 * y cada estrella se lee como "3 de 5 estrellas".
 */
export function SelectorDeEstrellas({ etiqueta, valor, alCambiar, error, deshabilitado }: SelectorProps) {
  const id = useId();
  return (
    <fieldset
      className="flex flex-col gap-1.5"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      disabled={deshabilitado}
    >
      <legend className="mb-1.5 text-sm font-semibold">{etiqueta}</legend>
      <StarRating
        etiqueta={etiqueta}
        describirPor={error ? `${id}-error` : undefined}
        max={MAXIMO}
        value={valor ?? 0}
        onValueChange={alCambiar}
        size={28}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/**
 * Muestra un valor de 1 a 5 en estrellas (redondeado a la estrella más cercana) y el número con
 * sus decimales. Un lector de pantalla lee "4,33 de 5 estrellas".
 */
export function Estrellas({ valor }: { valor: number }) {
  const llenas = Math.round(valor);
  const texto = valor.toLocaleString("es-AR", { maximumFractionDigits: 2 });
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="tracking-wide">
        <span className="text-terracotta">{"★".repeat(llenas)}</span>
        <span className="text-input">{"★".repeat(MAXIMO - llenas)}</span>
      </span>
      <span>
        {texto}
        <span className="sr-only"> de {MAXIMO} estrellas</span>
      </span>
    </span>
  );
}
