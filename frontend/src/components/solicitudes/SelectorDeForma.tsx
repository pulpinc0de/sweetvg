"use client";

import { type ReactNode, useId } from "react";
import type { OpcionDeLista } from "@/types/solicitudes";

/** El dibujo de cada forma, en un cuadro de 48 × 48. Las formas que no están acá usan el de "Otra". */
const DIBUJOS: Record<string, ReactNode> = {
  Redonda: <circle cx="24" cy="24" r="18" />,
  Cuadrada: <rect x="7" y="7" width="34" height="34" rx="3" />,
  Ovalada: <ellipse cx="24" cy="24" rx="20" ry="13" />,
  Corazon: (
    <path d="M24 40C10 30 5 23 5 16C5 10 9.5 6 15 6C19 6 22.5 8.5 24 12C25.5 8.5 29 6 33 6C38.5 6 43 10 43 16C43 23 38 30 24 40Z" />
  ),
  Mariposa: (
    <>
      <ellipse cx="15" cy="17" rx="10" ry="8" transform="rotate(-25 15 17)" />
      <ellipse cx="33" cy="17" rx="10" ry="8" transform="rotate(25 33 17)" />
      <ellipse cx="16.5" cy="32" rx="7" ry="6" transform="rotate(20 16.5 32)" />
      <ellipse cx="31.5" cy="32" rx="7" ry="6" transform="rotate(-20 31.5 32)" />
      <line x1="24" y1="11" x2="24" y2="40" />
    </>
  ),
  Estrella: (
    <polygon points="24,6 28.7,18.5 42.1,19.1 31.6,27.5 35.2,40.4 24,33 12.8,40.4 16.4,27.5 5.9,19.1 19.3,18.5" />
  ),
  Otra: (
    <>
      <circle cx="24" cy="24" r="18" strokeDasharray="4 4" />
      <text x="24" y="31" textAnchor="middle" fontSize="20" fill="currentColor" stroke="none">
        ?
      </text>
    </>
  ),
};

/** La figura de una forma de piso. Es decorativa: el nombre de la forma siempre va escrito al lado. */
export function FiguraDeForma({ forma, className }: { forma: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinejoin="round"
      className={className}
    >
      {DIBUJOS[forma] ?? DIBUJOS.Otra}
    </svg>
  );
}

interface Props {
  /** Texto del grupo, por ejemplo "Forma del piso 1". */
  etiqueta: string;
  formas: OpcionDeLista[];
  valor: string;
  error?: string;
  deshabilitado?: boolean;
  alElegir: (forma: string) => void;
}

/** Las formas del piso como tarjetas con su figura, para ver de un vistazo qué se está eligiendo. */
export function SelectorDeForma({ etiqueta, formas, valor, error, deshabilitado, alElegir }: Props) {
  const id = useId();

  return (
    <fieldset
      className="flex flex-col gap-1.5"
      aria-describedby={error ? `${id}-error` : undefined}
      disabled={deshabilitado}
    >
      <legend className="mb-1.5 text-sm font-semibold">
        {etiqueta}
        <span aria-hidden="true" className="text-terracotta">
          {" "}
          *
        </span>
      </legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {formas.map((forma) => {
          const elegida = valor === forma.valor;
          return (
            <label
              key={forma.valor}
              className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-center text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-terracotta ${
                elegida
                  ? "border-terracotta bg-paper font-semibold text-terracotta"
                  : error
                    ? "border-error bg-white text-ink"
                    : "border-line-strong bg-white text-ink"
              }`}
            >
              <input
                type="radio"
                name={`${id}-forma`}
                value={forma.valor}
                checked={elegida}
                required
                className="sr-only"
                onChange={() => alElegir(forma.valor)}
              />
              <FiguraDeForma forma={forma.valor} className="size-10" />
              {forma.etiqueta}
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
