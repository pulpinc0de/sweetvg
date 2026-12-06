"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { Paginador } from "@/components/ui/Paginador";
import { PEDIDOS_POR_PAGINA, useBuscarPedidos } from "@/hooks/usePedidos";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { EstadoPedido, FiltrosDeBusqueda } from "@/types/pedidos";
import {
  CamposDeFecha,
  NavegacionPedidos,
  Telefono,
  esErrorDeFiltros,
  tonoDeEstado,
} from "./compartido";

const ESPERA_AL_ESCRIBIR_MS = 300;

/** "Buscar Pedido": cualquier pedido, activo o histórico, por número, nombre o teléfono del cliente. */
export function BuscarPedidos() {
  const [escrito, setEscrito] = useState("");
  const [filtros, setFiltros] = useState<FiltrosDeBusqueda>({
    busqueda: "",
    estado: "",
    desde: "",
    hasta: "",
    orden: "retiro",
    sentido: "reciente",
    pagina: 1,
  });

  // La búsqueda se envía al servidor cuando se deja de escribir un instante.
  useEffect(() => {
    const espera = setTimeout(() => {
      setFiltros((actuales) =>
        actuales.busqueda === escrito ? actuales : { ...actuales, busqueda: escrito, pagina: 1 },
      );
    }, ESPERA_AL_ESCRIBIR_MS);
    return () => clearTimeout(espera);
  }, [escrito]);

  const consulta = useBuscarPedidos(filtros);
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;
  const cambiar = (cambios: Partial<FiltrosDeBusqueda>) =>
    setFiltros({ ...filtros, ...cambios, pagina: 1 });
  const hayFiltros =
    filtros.busqueda.trim() !== "" || filtros.estado !== "" || filtros.desde !== "" || filtros.hasta !== "";

  return (
    <section aria-labelledby="titulo-busqueda" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 id="titulo-busqueda" className="font-serif text-3xl">
          Pedidos
        </h1>
        <p className="text-ink-soft">
          Buscá cualquier pedido, en curso o ya terminado, para ver su detalle.
        </p>
      </header>
      <NavegacionPedidos />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-4">
          <CampoTexto
            etiqueta="Número de pedido, nombre o teléfono del cliente"
            type="search"
            value={escrito}
            error={error?.errores.busqueda?.[0]}
            onChange={(evento) => setEscrito(evento.target.value)}
            placeholder="Por ejemplo: 21, Ana o 3751 40-1234"
          />
        </div>
        <CampoSeleccion
          etiqueta="Estado"
          value={filtros.estado}
          error={error?.errores.estado?.[0]}
          onChange={(evento) => cambiar({ estado: evento.target.value as "" | EstadoPedido })}
        >
          <option value="">Todos</option>
          <option value="PendienteDeSena">Pendiente de seña</option>
          <option value="Senado">Señado</option>
          <option value="EnProduccion">En producción</option>
          <option value="ListoParaEntrega">Listo para retirar</option>
          <option value="Entregado">Entregado</option>
          <option value="Cancelado">Cancelado</option>
        </CampoSeleccion>
        <CamposDeFecha filtros={filtros} error={error} alCambiar={cambiar} />
        <CampoSeleccion
          etiqueta="Ordenar por"
          value={filtros.orden}
          error={error?.errores.orden?.[0]}
          onChange={(evento) => cambiar({ orden: evento.target.value as FiltrosDeBusqueda["orden"] })}
        >
          <option value="retiro">Fecha de retiro</option>
          <option value="compra">Fecha de compra</option>
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta="Mostrar primero"
          value={filtros.sentido}
          error={error?.errores.sentido?.[0]}
          onChange={(evento) => cambiar({ sentido: evento.target.value as FiltrosDeBusqueda["sentido"] })}
        >
          <option value="reciente">Lo más reciente</option>
          <option value="antiguo">Lo más antiguo</option>
        </CampoSeleccion>
      </div>

      <Resultados
        consulta={consulta}
        hayFiltros={hayFiltros}
        paginaPedida={filtros.pagina}
        alCambiarPagina={(pagina) => setFiltros({ ...filtros, pagina })}
      />
    </section>
  );
}

function Resultados({
  consulta,
  hayFiltros,
  paginaPedida,
  alCambiarPagina,
}: {
  consulta: ReturnType<typeof useBuscarPedidos>;
  hayFiltros: boolean;
  paginaPedida: number;
  alCambiarPagina: (pagina: number) => void;
}) {
  if (consulta.isPending) return <Cargando texto="Buscando pedidos…" />;
  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    if (esErrorDeFiltros(error)) {
      return <Alerta tono="error">Revisá los filtros marcados.</Alerta>;
    }
    return (
      <EstadoError
        mensajes={error.mensajes}
        alReintentar={error.status === 403 ? undefined : () => void consulta.refetch()}
      />
    );
  }

  const { items, total, pagina, limite } = consulta.data;
  if (items.length === 0) {
    return hayFiltros ? (
      <EstadoVacio
        titulo="No se encontraron pedidos activos o históricos bajo esos criterios"
        texto="Probá con otro número, nombre o teléfono, o quitá los filtros."
      />
    ) : (
      <EstadoVacio titulo="Todavía no hay pedidos registrados" />
    );
  }

  return (
    <div className="flex flex-col gap-4" aria-busy={consulta.isFetching}>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Pedidos encontrados</caption>
          <thead className="bg-muted text-ink-soft">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Pedido</th>
              <th scope="col" className="px-4 py-3 font-semibold">Cliente</th>
              <th scope="col" className="px-4 py-3 font-semibold">Compra</th>
              <th scope="col" className="px-4 py-3 font-semibold">Retiro</th>
              <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((pedido) => (
              <tr key={pedido.id} className="hover:bg-secondary">
                <td className="px-4 py-3">
                  <Link
                    href={`/panel/pedidos/${pedido.id}`}
                    className="font-semibold text-terracotta-text hover:underline"
                  >
                    N° {pedido.numero}
                  </Link>
                  <span className="block text-ink-soft">
                    {pedido.tipoPedidoEtiqueta} · {pedido.canalEtiqueta}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="block">{pedido.cliente}</span>
                  <Telefono numero={pedido.telefono} />
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{formatearMomento(pedido.fechaPedido)} hs</td>
                <td className="px-4 py-3 whitespace-nowrap">{formatearMomento(pedido.fechaRetiro)} hs</td>
                <td className="px-4 py-3">
                  <Insignia tono={tonoDeEstado(pedido.estado)}>{pedido.estadoEtiqueta}</Insignia>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {formatearPrecio(pedido.montoTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginador
        pagina={pagina}
        limite={limite || PEDIDOS_POR_PAGINA}
        total={total}
        deshabilitado={consulta.isFetching && paginaPedida !== pagina}
        alCambiar={alCambiarPagina}
      />
    </div>
  );
}
