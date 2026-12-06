"use client";

import { useId, useState } from "react";
import { formatearFechaLarga, formatearMesYAnio } from "@/lib/formatos";
import type { DiaDeRetiro } from "@/types/compras";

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
  /** Los días en que se atiende, con las horas de cada uno. Los demás (pasados, cerrados) quedan bloqueados. */
  dias: DiaDeRetiro[];
  /** El día de hoy según el servidor: se marca, aunque ya no se pueda retirar. */
  hoy: string;
  valor: string;
  alElegir: (fecha: string) => void;
  deshabilitado?: boolean;
  error?: string;
  /** Por qué hay días tachados (por ejemplo, la anticipación que pide el pedido). La escribe el servidor. */
  aclaracion?: string;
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

/** El nombre accesible de un casillero: avisa si es hoy y si ya no se puede retirar ese día. */
function nombreDelDia(fecha: string, hayLugar: boolean, esHoy: boolean): string {
  const nombre = formatearFechaLarga(fecha);
  if (esHoy) return hayLugar ? `${nombre} (hoy)` : `${nombre} (hoy), ya no quedan horarios`;
  return hayLugar ? nombre : `${nombre}, no disponible`;
}

/**
 * Calendario para elegir el día de retiro. Solo se pueden elegir los días que el servidor ofrece;
 * el resto (días pasados, días sin atención, fechas muy lejanas) se ve bloqueado.
 */
export function CalendarioDeRetiro({
  etiqueta,
  dias,
  hoy,
  valor,
  alElegir,
  deshabilitado = false,
  error,
  aclaracion,
}: Props) {
  const id = useId();
  const conLugar = new Set(dias.filter((dia) => dia.horas.length > 0).map((dia) => dia.fecha));
  const meses = [...new Set([hoy, ...dias.map((dia) => dia.fecha)].map(mesDe))].sort();
  const mesDelValor = valor ? meses.indexOf(mesDe(valor)) : -1;
  // Sin un día elegido, se abre en el primer mes donde hay lugar: con una anticipación larga
  // (30 o 60 días) el mes de hoy no tiene ningún día para elegir.
  const primerDiaConLugar = dias.find((dia) => dia.horas.length > 0);
  const mesDelPrimerLugar = primerDiaConLugar ? meses.indexOf(mesDe(primerDiaConLugar.fecha)) : -1;
  const [indiceElegido, setIndice] = useState(
    mesDelValor >= 0 ? mesDelValor : Math.max(mesDelPrimerLugar, 0),
  );
  const indice = Math.min(indiceElegido, Math.max(meses.length - 1, 0));

  // La lista siempre tiene al menos el mes de hoy.
  const [anio, mes] = meses[indice].split("-").map(Number);
  const casilleros = casillerosDelMes(anio, mes);

  return (
    <div
      role="group"
      aria-labelledby={`${id}-etiqueta`}
      aria-describedby={aclaracion ? `${id}-aclaracion` : undefined}
      className="flex flex-col gap-1.5"
    >
      <span id={`${id}-etiqueta`} className="text-sm font-semibold">
        {etiqueta}
      </span>
      {aclaracion && (
        <p id={`${id}-aclaracion`} className="rounded-xl bg-muted px-3 py-2 text-sm font-medium text-ink">
          {aclaracion}
        </p>
      )}

      <div
        className={`flex flex-col gap-2 rounded-xl border bg-card p-3 ${error ? "border-error" : "border-input"}`}
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Mes anterior"
            disabled={indice === 0 || deshabilitado}
            onClick={() => setIndice(indice - 1)}
            className="min-h-11 min-w-11 rounded-xl text-lg font-semibold text-terracotta-text hover:bg-secondary disabled:opacity-30"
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
            className="min-h-11 min-w-11 rounded-xl text-lg font-semibold text-terracotta-text hover:bg-secondary disabled:opacity-30"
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
            const hayLugar = conLugar.has(fecha);
            const esHoy = fecha === hoy;
            const elegido = fecha === valor;
            return (
              <button
                key={fecha}
                type="button"
                disabled={!hayLugar || deshabilitado}
                aria-pressed={elegido}
                aria-label={nombreDelDia(fecha, hayLugar, esHoy)}
                onClick={() => alElegir(fecha)}
                className={`min-h-11 rounded-xl text-sm ${
                  elegido
                    ? "bg-terracotta font-bold text-white"
                    : hayLugar
                      ? "font-semibold text-ink hover:bg-secondary"
                      : esHoy
                        ? "text-ink-soft"
                        : "text-ink-soft/40 line-through"
                } ${esHoy ? "ring-2 ring-inset ring-terracotta" : ""} disabled:cursor-not-allowed`}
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
        <p className="text-sm text-ink-soft">
          {aclaracion ? "El día de hoy está marcado." : "Los días tachados no están disponibles. El día de hoy está marcado."}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}
