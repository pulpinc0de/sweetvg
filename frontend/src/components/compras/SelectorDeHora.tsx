"use client";

import { useId } from "react";

interface Props {
  etiqueta: string;
  /** Las horas que se pueden elegir, `HH:mm`. */
  horas: string[];
  /** Las horas que ya pasaron: se ven, pero bloqueadas y tachadas. */
  horasPasadas: string[];
  valor: string;
  alElegir: (hora: string) => void;
  /** Mientras no se elige un día no hay horas que mostrar. */
  sinDia: boolean;
  deshabilitado?: boolean;
  error?: string;
}

/** Las horas de retiro de un día, para tocar. Las que ya pasaron hoy no se pueden elegir. */
export function SelectorDeHora({
  etiqueta,
  horas,
  horasPasadas,
  valor,
  alElegir,
  sinDia,
  deshabilitado = false,
  error,
}: Props) {
  const id = useId();
  const todas = [
    ...horas.map((hora) => ({ hora, pasada: false })),
    ...horasPasadas.map((hora) => ({ hora, pasada: true })),
  ].sort((a, b) => a.hora.localeCompare(b.hora));

  return (
    <div role="group" aria-labelledby={`${id}-etiqueta`} className="flex flex-col gap-1.5">
      <span id={`${id}-etiqueta`} className="text-sm font-semibold">
        {etiqueta}
      </span>

      {sinDia ? (
        <p className="text-sm text-ink-soft">Primero elegí un día.</p>
      ) : todas.length === 0 || horas.length === 0 ? (
        <p className="text-sm text-ink-soft">Ya no quedan horarios disponibles para este día.</p>
      ) : null}

      {todas.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {todas.map(({ hora, pasada }) => (
            <button
              key={hora}
              type="button"
              disabled={pasada || deshabilitado}
              aria-pressed={hora === valor}
              aria-label={pasada ? `${hora} hs, ya pasó` : `${hora} hs`}
              onClick={() => alElegir(hora)}
              className={`min-h-11 rounded-lg border text-sm ${
                hora === valor
                  ? "border-terracotta bg-terracotta font-bold text-white"
                  : pasada
                    ? "border-line text-ink-soft/40 line-through"
                    : "border-line-strong bg-white font-semibold text-ink hover:bg-blush"
              } disabled:cursor-not-allowed`}
            >
              {hora}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}
