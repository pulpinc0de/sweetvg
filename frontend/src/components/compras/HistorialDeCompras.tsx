"use client";

import Link from "next/link";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useHistorialDeCompras } from "@/hooks/useCompras";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";

/** El listado de compras ya retiradas. El orden, el resumen y los montos los arma el servidor. */
export function HistorialDeCompras() {
  const consulta = useHistorialDeCompras();

  if (consulta.isPending) return <Cargando texto="Buscando tus compras…" />;
  if (consulta.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  }

  const compras = consulta.data;
  if (compras.length === 0) {
    return (
      <EstadoVacio
        titulo="Todavía no registrás compras finalizadas en tu cuenta."
        texto="Cuando retires una compra en el local, la vas a ver acá."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {compras.map((compra) => (
        <li key={compra.id}>
          <Link
            href={`/compra/${compra.id}`}
            className="flex flex-col gap-1 rounded-xl border border-line bg-white p-4 hover:bg-paper sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <span className="flex flex-col gap-0.5">
              <span className="text-sm text-ink-soft">
                {compra.tipo} · N° {compra.numeroVenta} · {formatearMomento(compra.fechaHora)}
              </span>
              <span className="font-semibold">{compra.resumen}</span>
            </span>
            <span className="font-serif text-xl whitespace-nowrap">
              {formatearPrecio(compra.montoTotal)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
