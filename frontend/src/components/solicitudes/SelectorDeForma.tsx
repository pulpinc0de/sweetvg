"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { CampoSeleccion } from "@/components/ui/Campo";
import type { OpcionDeLista } from "@/types/solicitudes";

/** La foto del bizcochuelo que sale de cada molde (en `public/`). */
const FOTOS: Record<string, string> = {
  Redonda: "/molde-redondo.jpg",
  Cuadrada: "/molde-cuadrado.jpg",
  Ovalada: "/molde-ovalado.jpg",
  Corazon: "/molde-corazon.jpg",
  Mariposa: "/molde-mariposa.jpg",
  Estrella: "/molde-estrella.jpg",
};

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
  etiqueta: string;
  formas: OpcionDeLista[];
  valor: string;
  error?: string;
  deshabilitado?: boolean;
  alElegir: (forma: string) => void;
}

/** Las formas en un desplegable y, al lado, una tarjeta chica con el molde elegido. */
export function SelectorDeForma({ etiqueta, formas, valor, error, deshabilitado, alElegir }: Props) {
  const elegida = formas.find((forma) => forma.valor === valor);

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className="flex-1">
        <CampoSeleccion
          etiqueta={etiqueta}
          ayuda="Todos los pisos llevan la misma forma."
          required
          value={valor}
          error={error}
          disabled={deshabilitado}
          className="rounded-md!"
          onChange={(e) => alElegir(e.target.value)}
        >
          <option value="">Elegí la forma</option>
          {formas.map((forma) => (
            <option key={forma.valor} value={forma.valor}>
              {forma.etiqueta}
            </option>
          ))}
        </CampoSeleccion>
      </div>
      {/* "Otra" no tiene molde que mostrar: se describe con palabras. */}
      {elegida && valor !== "Otra" && (
        <figure
          key={valor}
          className="aparece w-36 shrink-0 self-center overflow-hidden rounded-md border border-border bg-card shadow-sm sm:self-start"
        >
          {FOTOS[valor] ? (
            <Image
              src={FOTOS[valor]}
              alt={`Bizcochuelo del molde: ${elegida.etiqueta}`}
              width={480}
              height={480}
              sizes="144px"
              className="aspect-square w-full object-cover"
            />
          ) : (
            <div className="flex aspect-square items-center justify-center bg-muted">
              <FiguraDeForma forma={valor} className="size-20 text-ink-soft" />
            </div>
          )}
          <figcaption className="px-2 py-1 text-center text-sm font-semibold">{elegida.etiqueta}</figcaption>
        </figure>
      )}
    </div>
  );
}
