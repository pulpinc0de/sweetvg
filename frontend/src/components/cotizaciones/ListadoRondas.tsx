"use client";

import Link from "next/link";
import { useState } from "react";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { Paginador } from "@/components/ui/Paginador";
import { RONDAS_POR_PAGINA, useRondas } from "@/hooks/useCotizaciones";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento } from "@/lib/formatos";
import type { EstadoRonda } from "@/types/cotizaciones";

export const TONO_RONDA: Record<EstadoRonda, "aviso" | "ok" | "apagado"> = {
  Abierta: "aviso",
  Cerrada: "ok",
  Encargada: "apagado",
};

/**
 * Las cotizaciones a proveedores: cada una junta las solicitudes que se mandaron cuando uno o
 * más insumos bajaron de su mínimo. Desde acá se entra a comparar, encargar y calificar.
 */
export function ListadoRondas() {
  const [pagina, setPagina] = useState(1);
  const consulta = useRondas(pagina);

  let contenido;
  if (consulta.isPending) {
    contenido = <Cargando texto="Buscando cotizaciones…" />;
  } else if (consulta.isError) {
    contenido = (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  } else if (consulta.data.items.length === 0) {
    contenido = (
      <EstadoVacio
        titulo="Todavía no se pidió ninguna cotización"
        texto="Se pide sola cuando un insumo baja de su stock mínimo, a cada uno de sus proveedores."
      />
    );
  } else {
    const { items, total, limite } = consulta.data;
    contenido = (
      <div className="flex flex-col gap-4" aria-busy={consulta.isFetching}>
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Cotizaciones a proveedores</caption>
            <thead className="bg-muted text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Cotización</th>
                <th scope="col" className="px-4 py-3 font-semibold">Pedida</th>
                <th scope="col" className="px-4 py-3 font-semibold">Insumos</th>
                <th scope="col" className="px-4 py-3 font-semibold">Respondieron</th>
                <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((ronda) => (
                <tr key={ronda.id} className="hover:bg-secondary">
                  <td className="px-4 py-3">
                    <Link
                      href={`/panel/cotizaciones/${ronda.id}`}
                      className="font-semibold text-terracotta-text hover:underline"
                    >
                      N° {ronda.numero}
                    </Link>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatearMomento(ronda.fechaCreacion)} hs</td>
                  <td className="px-4 py-3">{ronda.insumos.join(", ")}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {ronda.respondieron} de {ronda.proveedores}
                  </td>
                  <td className="px-4 py-3">
                    <Insignia tono={TONO_RONDA[ronda.estado]}>{ronda.estadoEtiqueta}</Insignia>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginador
          pagina={pagina}
          limite={limite || RONDAS_POR_PAGINA}
          total={total}
          deshabilitado={consulta.isFetching}
          alCambiar={setPagina}
        />
      </div>
    );
  }

  return (
    <section aria-labelledby="titulo-cotizaciones" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 id="titulo-cotizaciones" className="font-serif text-3xl">
          Cotizaciones a proveedores
        </h1>
        <p className="text-ink-soft">
          Cada proveedor carga su precio y la cantidad que puede entregar con el enlace que le llega. Al responder
          todos o vencer el plazo, se compara y se reparte cada insumo: primero el mejor precio.
        </p>
      </header>
      {contenido}
    </section>
  );
}
