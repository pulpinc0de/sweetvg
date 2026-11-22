"use client";

import { useId } from "react";

const MAXIMO = 5;
const VALORES = Array.from({ length: MAXIMO }, (_, i) => i + 1);

const describir = (valor: number) => `${valor} de ${MAXIMO} estrellas`;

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
      <div className="flex gap-1">
        {VALORES.map((estrella) => {
          const encendida = valor !== null && estrella <= valor;
          return (
            <label
              key={estrella}
              className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg text-3xl leading-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-terracotta"
            >
              <input
                type="radio"
                name={id}
                value={estrella}
                checked={valor === estrella}
                onChange={() => alCambiar(estrella)}
                aria-label={describir(estrella)}
                className="sr-only"
              />
              <span aria-hidden="true" className={encendida ? "text-terracotta" : "text-line-strong"}>
                ★
              </span>
            </label>
          );
        })}
      </div>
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
        <span className="text-line-strong">{"★".repeat(MAXIMO - llenas)}</span>
      </span>
      <span>
        {texto}
        <span className="sr-only"> de {MAXIMO} estrellas</span>
      </span>
    </span>
  );
}
