"use client";

import Link from "next/link";
import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { CampoSeleccion } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useAgendaDePedidos } from "@/hooks/usePedidos";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { EstadoDeLaAgenda, FiltrosDeAgenda, TipoDePedido } from "@/types/pedidos";
import {
  CamposDeFecha,
  NavegacionPedidos,
  Telefono,
  esErrorDeFiltros,
  tonoDeEstado,
  tonoDePago,
} from "./compartido";

const SIN_FILTROS: FiltrosDeAgenda = { estado: "", tipo: "", desde: "", hasta: "" };

/**
 * "Agenda de Pedidos": el seguimiento de cobros y retiros de los pedidos en curso (señados, en
 * producción y listos para retirar), ordenados por el día de retiro.
 */
export function AgendaDePedidos() {
  const [filtros, setFiltros] = useState<FiltrosDeAgenda>(SIN_FILTROS);
  const consulta = useAgendaDePedidos(filtros);
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;
  const cambiar = (cambios: Partial<FiltrosDeAgenda>) => setFiltros({ ...filtros, ...cambios });
  const hayFiltros = Object.values(filtros).some((valor) => valor !== "");

  return (
    <section aria-labelledby="titulo-agenda" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 id="titulo-agenda" className="font-serif text-3xl">
          Pedidos
        </h1>
        <p className="text-ink-soft">
          Los pedidos en curso, del retiro más próximo al más lejano, con lo que falta cobrar.
        </p>
      </header>
      <NavegacionPedidos />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CampoSeleccion
          etiqueta="Estado"
          value={filtros.estado}
          error={error?.errores.estado?.[0]}
          onChange={(evento) => cambiar({ estado: evento.target.value as "" | EstadoDeLaAgenda })}
        >
          <option value="">Todos los activos</option>
          <option value="Senado">Señados</option>
          <option value="EnProduccion">En producción</option>
          <option value="ListoParaEntrega">Listos para retirar</option>
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta="Tipo de pedido"
          value={filtros.tipo}
          error={error?.errores.tipo?.[0]}
          onChange={(evento) => cambiar({ tipo: evento.target.value as "" | TipoDePedido })}
        >
          <option value="">Todos</option>
          <option value="Torta">Torta</option>
          <option value="MesaDulce">Mesa dulce</option>
          <option value="TortaConMesaDulce">Torta con mesa dulce</option>
        </CampoSeleccion>
        <CamposDeFecha filtros={filtros} error={error} alCambiar={cambiar} />
      </div>

      <Resultados consulta={consulta} hayFiltros={hayFiltros} />
    </section>
  );
}

function Resultados({
  consulta,
  hayFiltros,
}: {
  consulta: ReturnType<typeof useAgendaDePedidos>;
  hayFiltros: boolean;
}) {
  if (consulta.isPending) return <Cargando texto="Cargando la agenda…" />;
  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    if (esErrorDeFiltros(error)) {
      return <Alerta tono="error">Revisá los filtros marcados.</Alerta>;
    }
    return (
      <EstadoError
        mensajes={error.mensajes}
        // Un problema de permisos no se arregla reintentando.
        alReintentar={error.status === 403 ? undefined : () => void consulta.refetch()}
      />
    );
  }

  const pedidos = consulta.data;
  if (pedidos.length === 0) {
    return hayFiltros ? (
      <EstadoVacio
        titulo="No hay pedidos activos con esos filtros"
        texto="Probá con otras fechas u otro estado, o quitá los filtros."
      />
    ) : (
      <EstadoVacio titulo="No hay pedidos activos en este momento." />
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border" aria-busy={consulta.isFetching}>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Pedidos en curso, ordenados por fecha de retiro</caption>
        <thead className="bg-muted text-ink-soft">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">Retiro</th>
            <th scope="col" className="px-4 py-3 font-semibold">Pedido</th>
            <th scope="col" className="px-4 py-3 font-semibold">Cliente</th>
            <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
            <th scope="col" className="px-4 py-3 font-semibold">Pago</th>
            <th scope="col" className="px-4 py-3 text-right font-semibold">Saldo</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {pedidos.map((pedido) => (
            <tr key={pedido.id} className="hover:bg-secondary">
              <td className="px-4 py-3 whitespace-nowrap">{formatearMomento(pedido.fechaRetiro)} hs</td>
              <td className="px-4 py-3">
                <Link
                  href={`/panel/pedidos/${pedido.id}`}
                  className="font-semibold text-terracotta-text hover:underline"
                >
                  N° {pedido.numero}
                </Link>
                <span className="block text-ink-soft">{pedido.tipoPedidoEtiqueta}</span>
              </td>
              <td className="px-4 py-3">
                <span className="block">{pedido.cliente}</span>
                <Telefono numero={pedido.telefono} />
              </td>
              <td className="px-4 py-3">
                <Insignia tono={tonoDeEstado(pedido.estado)}>{pedido.estadoEtiqueta}</Insignia>
              </td>
              <td className="px-4 py-3">
                <Insignia tono={tonoDePago(pedido.estadoPago)}>{pedido.estadoPagoEtiqueta}</Insignia>
              </td>
              <td className="px-4 py-3 text-right whitespace-nowrap">
                {formatearPrecio(pedido.saldoPendiente)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
