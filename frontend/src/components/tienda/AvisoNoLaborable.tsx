"use client";

import { usePeriodosCerrados } from "@/hooks/usePeriodosNoLaborables";
import { formatearFecha } from "@/lib/formatos";

/**
 * Aviso de la tienda cuando el local no va a estar disponible. Si no hay períodos cargados (o no
 * se pudieron consultar), no ocupa lugar: las fechas igual quedan bloqueadas en el servidor.
 */
export function AvisoNoLaborable() {
  const { data } = usePeriodosCerrados();
  if (!data || data.length === 0) return null;

  return (
    <div
      role="status"
      className="border-b border-border bg-butter px-4 py-2.5 text-center text-sm font-medium text-amber-text"
    >
      {data.map((periodo) => (
        <p key={periodo.fechaDesde}>
          {periodo.fechaDesde === periodo.fechaHasta
            ? `El local no estará disponible el ${formatearFecha(periodo.fechaDesde)}.`
            : `El local no estará disponible del ${formatearFecha(periodo.fechaDesde)} al ${formatearFecha(periodo.fechaHasta)}.`}
        </p>
      ))}
    </div>
  );
}
