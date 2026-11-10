"use client";

import { useId, useState } from "react";
import { formatearFechaLarga, formatearMesYAnio } from "@/lib/formatos";

const DIAS_DE_LA_SEMANA = [
  { corto: "Lun", largo: "lunes" },
  { corto: "Mar", largo: "martes" },
  { corto: "Mié", largo: "miércoles" },
  { corto: "Jue", largo: "jueves" },
  { corto: "Vie", largo: "viernes" },
  { corto: "Sáb", largo: "sábado" },
  { corto: "Dom", largo: "domingo" },
];

interface Props {
  etiqueta: string;
  /** Los días (`AAAA-MM-DD`) que el servidor ofrece. Todos los demás (pasados, cerrados) quedan bloqueados. */
  diasDisponibles: string[];
  valor: string;
  alElegir: (fecha: string) => void;
  deshabilitado?: boolean;
  error?: string;
}

function mesDe(fecha: string): string {
  return fecha.slice(0, 7);
}

/** Los casilleros de un mes, con la semana empezando el lunes: `null` es un hueco antes del día 1. */
function casillerosDelMes(anio: number, mes: number): (number | null)[] {
  const huecos = (new Date(Date.UTC(anio, mes - 1, 1)).getUTCDay() + 6) % 7;
  const cantidadDeDias = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return [
    ...Array.from<null>({ length: huecos }).fill(null),
    ...Array.from({ length: cantidadDeDias }, (_, i) => i + 1),
  ];
}

/**
 * Calendario para elegir el día de retiro. Solo se pueden elegir los días que el servidor ofrece;
 * el resto (días pasados, días sin atención, fechas muy lejanas) se ve bloqueado.
 */
export function CalendarioDeRetiro({
  etiqueta,
  diasDisponibles,
  valor,
  alElegir,
  deshabilitado = false,
  error,
}: Props) {
  const id = useId();
  const disponibles = new Set(diasDisponibles);
  const meses = [...new Set(diasDisponibles.map(mesDe))].sort();
  const mesDelValor = valor ? meses.indexOf(mesDe(valor)) : -1;
  const [indiceElegido, setIndice] = useState(mesDelValor >= 0 ? mesDelValor : 0);
  const indice = Math.min(indiceElegido, Math.max(meses.length - 1, 0));

  const [anio, mes] = (meses[indice] ?? "1970-01").split("-").map(Number);
  const casilleros = casillerosDelMes(anio, mes);

  return (
    <div role="group" aria-labelledby={`${id}-etiqueta`} className="flex flex-col gap-1.5">
      <span id={`${id}-etiqueta`} className="text-sm font-semibold">
        {etiqueta}
      </span>

      <div
        className={`flex flex-col gap-2 rounded-lg border bg-white p-3 ${error ? "border-error" : "border-line-strong"}`}
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Mes anterior"
            disabled={indice === 0 || deshabilitado}
            onClick={() => setIndice(indice - 1)}
            className="min-h-11 min-w-11 rounded-lg text-lg font-semibold text-terracotta-text hover:bg-paper disabled:opacity-30"
          >
            ‹
          </button>
          <p aria-live="polite" className="font-semibold capitalize">
            {formatearMesYAnio(anio, mes)}
          </p>
          <button
            type="button"
            aria-label="Mes siguiente"
            disabled={indice >= meses.length - 1 || deshabilitado}
            onClick={() => setIndice(indice + 1)}
            className="min-h-11 min-w-11 rounded-lg text-lg font-semibold text-terracotta-text hover:bg-paper disabled:opacity-30"
          >
            ›
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {DIAS_DE_LA_SEMANA.map((dia) => (
            <abbr
              key={dia.corto}
              title={dia.largo}
              className="py-1 text-xs font-semibold text-ink-soft no-underline"
            >
              {dia.corto}
            </abbr>
          ))}
          {casilleros.map((dia, posicion) => {
            if (dia === null) return <span key={`hueco-${posicion}`} />;
            const fecha = `${meses[indice]}-${String(dia).padStart(2, "0")}`;
            const hayLugar = disponibles.has(fecha);
            const elegido = fecha === valor;
            return (
              <button
                key={fecha}
                type="button"
                disabled={!hayLugar || deshabilitado}
                aria-pressed={elegido}
                aria-label={
                  hayLugar
                    ? formatearFechaLarga(fecha)
                    : `${formatearFechaLarga(fecha)}, no disponible`
                }
                onClick={() => alElegir(fecha)}
                className={`min-h-11 rounded-lg text-sm ${
                  elegido
                    ? "bg-terracotta font-bold text-white"
                    : hayLugar
                      ? "font-semibold text-ink hover:bg-blush"
                      : "text-ink-soft/40 line-through"
                } disabled:cursor-not-allowed`}
              >
                {dia}
              </button>
            );
          })}
        </div>
      </div>

      {valor ? (
        <p className="text-sm text-ink-soft">
          Elegiste: <span className="font-semibold text-ink">{formatearFechaLarga(valor)}</span>
        </p>
      ) : (
        <p className="text-sm text-ink-soft">Los días tachados no están disponibles.</p>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}
