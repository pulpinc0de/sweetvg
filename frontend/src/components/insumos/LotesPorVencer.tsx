"use client";

import Link from "next/link";
import { useState } from "react";
import { CampoSeleccion } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useInsumosActivos, useLotesPorVencer, useResumenVencimientos } from "@/hooks/useInsumos";
import { useProveedoresActivos } from "@/hooks/useProveedores";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha, formatearMomento } from "@/lib/formatos";
import type { FiltrosLotesPorVencer } from "@/types/inventario";
import { formatearCantidad } from "./cantidades";
import { SituacionDeLote } from "./SituacionDeLote";

/** Consultar Lotes Próximos a Vencer: los vencidos y los que vencen dentro de los días de alerta. */
export function LotesPorVencer() {
  const [filtros, setFiltros] = useState<FiltrosLotesPorVencer>({
    insumoId: "",
    proveedorId: "",
    estado: "",
  });
  const consulta = useLotesPorVencer(filtros);
  const resumen = useResumenVencimientos();
  const insumos = useInsumosActivos();
  const proveedores = useProveedoresActivos();
  const hayFiltros = filtros.insumoId !== "" || filtros.proveedorId !== "" || filtros.estado !== "";

  let resultados;
  if (consulta.isPending) {
    resultados = <Cargando texto="Buscando lotes…" />;
  } else if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    resultados = <EstadoError mensajes={error.mensajes} alReintentar={() => void consulta.refetch()} />;
  } else if (consulta.data.length === 0) {
    resultados = hayFiltros ? (
      <EstadoVacio titulo="No se encontraron lotes con esos criterios" texto="Probá con otros filtros." />
    ) : (
      <EstadoVacio
        titulo="No hay lotes próximos a vencer"
        texto="Todos los lotes con saldo están lejos de su vencimiento."
      />
    );
  } else {
    resultados = (
      <div className="overflow-x-auto rounded-2xl border border-border" aria-busy={consulta.isFetching}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Lotes vencidos y por vencer</caption>
          <thead className="bg-muted text-ink-soft">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Insumo
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Vencimiento
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Queda
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Proveedor
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Ingreso
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                <span className="sr-only">Acción</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {consulta.data.map((lote) => (
              <tr key={lote.loteId} className={lote.situacion === "Vencido" ? "bg-error-bg/40" : undefined}>
                <td className="px-4 py-3">
                  <Link
                    href={`/panel/insumos/${lote.insumo.id}`}
                    className="font-semibold text-terracotta-text hover:underline"
                  >
                    {lote.insumo.nombre}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>{formatearFecha(lote.fechaVencimiento)}</span>
                    <SituacionDeLote situacion={lote.situacion} diasParaVencer={lote.diasParaVencer} />
                  </div>
                </td>
                <td className="px-4 py-3">{formatearCantidad(lote.cantidadRestante, lote.unidad)}</td>
                <td className="px-4 py-3">{lote.proveedor?.nombre ?? "—"}</td>
                <td className="px-4 py-3">{formatearMomento(lote.fechaIngreso)}</td>
                <td className="px-4 py-3">
                  {lote.situacion === "Vencido" && (
                    <Link
                      href={`/panel/insumos/${lote.insumo.id}?baja=${lote.loteId}`}
                      className="font-semibold text-error hover:underline"
                    >
                      Dar de baja
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Lotes próximos a vencer</h1>
        <p className="text-ink-soft">
          Los lotes vencidos con saldo y los que vencen
          {resumen.data ? ` en los próximos ${resumen.data.diasAlerta} días` : " pronto"}. Usá primero los que
          están por vencer y dá de baja los vencidos.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-3">
        <CampoSeleccion
          etiqueta="Insumo"
          value={filtros.insumoId}
          onChange={(evento) => setFiltros({ ...filtros, insumoId: evento.target.value })}
        >
          <option value="">Todos</option>
          {(insumos.data ?? []).map((insumo) => (
            <option key={insumo.id} value={insumo.id}>
              {insumo.nombre}
            </option>
          ))}
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta="Proveedor"
          value={filtros.proveedorId}
          onChange={(evento) => setFiltros({ ...filtros, proveedorId: evento.target.value })}
        >
          <option value="">Todos</option>
          {(proveedores.data ?? []).map((proveedor) => (
            <option key={proveedor.id} value={proveedor.id}>
              {proveedor.nombre}
            </option>
          ))}
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta="Estado"
          value={filtros.estado}
          onChange={(evento) =>
            setFiltros({ ...filtros, estado: evento.target.value as FiltrosLotesPorVencer["estado"] })
          }
        >
          <option value="">Vencidos y por vencer</option>
          <option value="Vencido">Vencidos</option>
          <option value="PorVencer">Por vencer</option>
        </CampoSeleccion>
      </div>
      {resultados}
    </section>
  );
}
