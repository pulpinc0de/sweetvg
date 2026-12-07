"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { CampoFechaHora } from "@/components/ui/CampoFechaHora";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Paginador } from "@/components/ui/Paginador";
import { useBuscarCobrosDePedidos, VENTAS_POR_PAGINA } from "@/hooks/usePuntoDeVenta";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { FiltrosDeCobros } from "@/types/punto-venta";

const ESPERA_AL_ESCRIBIR_MS = 300;

/**
 * Los cobros de los pedidos personalizados: la seña (online o en el local) y el saldo. No son
 * ventas: son pagos de cada pedido, y desde acá se llega a su detalle.
 */
export function BuscarCobrosDePedidos() {
  const [escrito, setEscrito] = useState({ numero: "", cliente: "" });
  const [filtros, setFiltros] = useState<FiltrosDeCobros>({
    numero: "",
    cliente: "",
    desde: "",
    hasta: "",
    concepto: "",
    pagina: 1,
  });

  // Lo que se escribe se envía al servidor cuando se deja de escribir un instante.
  useEffect(() => {
    const espera = setTimeout(() => {
      setFiltros((actuales) =>
        actuales.numero === escrito.numero && actuales.cliente === escrito.cliente
          ? actuales
          : { ...actuales, ...escrito, pagina: 1 },
      );
    }, ESPERA_AL_ESCRIBIR_MS);
    return () => clearTimeout(espera);
  }, [escrito]);

  const consulta = useBuscarCobrosDePedidos(filtros);
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;
  const cambiar = (cambios: Partial<FiltrosDeCobros>) => setFiltros({ ...filtros, ...cambios, pagina: 1 });
  const hayFiltros = Object.entries(filtros).some(([clave, valor]) => clave !== "pagina" && valor !== "");

  return (
    <div className="flex flex-col gap-6">
      <p className="text-ink-soft">
        Las señas y los saldos que se cobraron de los pedidos personalizados, online o en el local. Tocá el número
        para ver el pedido.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <CampoTexto
          etiqueta="Número de pedido"
          inputMode="numeric"
          value={escrito.numero}
          error={error?.errores.numero?.[0]}
          onChange={(e) => setEscrito({ ...escrito, numero: e.target.value })}
        />
        <CampoTexto
          etiqueta="Cliente"
          type="search"
          placeholder="Nombre o teléfono"
          value={escrito.cliente}
          error={error?.errores.cliente?.[0]}
          onChange={(e) => setEscrito({ ...escrito, cliente: e.target.value })}
        />
        <CampoFechaHora
          etiqueta="Desde"
          value={filtros.desde}
          error={error?.errores.desde?.[0]}
          onChange={(valor) => cambiar({ desde: valor })}
        />
        <CampoFechaHora
          etiqueta="Hasta"
          value={filtros.hasta}
          error={error?.errores.hasta?.[0]}
          onChange={(valor) => cambiar({ hasta: valor })}
        />
        <CampoSeleccion
          etiqueta="Concepto"
          value={filtros.concepto}
          error={error?.errores.concepto?.[0]}
          onChange={(e) => cambiar({ concepto: e.target.value as FiltrosDeCobros["concepto"] })}
        >
          <option value="">Seña y saldo</option>
          <option value="Sena">Solo señas</option>
          <option value="Saldo">Solo saldos</option>
        </CampoSeleccion>
      </div>

      <Resultados
        consulta={consulta}
        hayFiltros={hayFiltros}
        paginaPedida={filtros.pagina}
        alCambiarPagina={(pagina) => setFiltros({ ...filtros, pagina })}
      />
    </div>
  );
}

function Resultados({
  consulta,
  hayFiltros,
  paginaPedida,
  alCambiarPagina,
}: {
  consulta: ReturnType<typeof useBuscarCobrosDePedidos>;
  hayFiltros: boolean;
  paginaPedida: number;
  alCambiarPagina: (pagina: number) => void;
}) {
  if (consulta.isPending) return <Cargando texto="Buscando cobros…" />;
  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    if (Object.keys(error.errores).length > 0) {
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
      <EstadoVacio titulo="No se encontraron cobros" texto="Probá con otro número, cliente o fecha, o quitá los filtros." />
    ) : (
      <EstadoVacio titulo="Todavía no hay cobros de pedidos" />
    );
  }

  return (
    <div className="flex flex-col gap-4" aria-busy={consulta.isFetching}>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Cobros de pedidos encontrados</caption>
          <thead className="bg-muted text-ink-soft">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Pedido</th>
              <th scope="col" className="px-4 py-3 font-semibold">Fecha</th>
              <th scope="col" className="px-4 py-3 font-semibold">Cliente</th>
              <th scope="col" className="px-4 py-3 font-semibold">Concepto</th>
              <th scope="col" className="px-4 py-3 font-semibold">Medio de pago</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Monto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((cobro) => (
              <tr key={cobro.id} className="hover:bg-secondary">
                <td className="px-4 py-3">
                  <Link
                    href={`/panel/pedidos/${cobro.pedidoId}`}
                    className="font-semibold text-terracotta-text hover:underline"
                  >
                    N° {cobro.numeroPedido}
                  </Link>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{formatearMomento(cobro.fechaHora)} hs</td>
                <td className="px-4 py-3">{cobro.cliente}</td>
                <td className="px-4 py-3">{cobro.conceptoEtiqueta}</td>
                <td className="px-4 py-3">{cobro.medioPago}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap">{formatearPrecio(cobro.monto)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginador
        pagina={pagina}
        limite={limite || VENTAS_POR_PAGINA}
        total={total}
        deshabilitado={consulta.isFetching && paginaPedida !== pagina}
        alCambiar={alCambiarPagina}
      />
    </div>
  );
}
