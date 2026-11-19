"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { Paginador } from "@/components/ui/Paginador";
import { useBuscarVentas, VENTAS_POR_PAGINA } from "@/hooks/usePuntoDeVenta";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { CanalVenta, EstadoVenta, FiltrosDeVentas } from "@/types/punto-venta";
import { CANALES_DE_VENTA, ESTADOS_DE_VENTA } from "./estadoDeVenta";

const ESPERA_AL_ESCRIBIR_MS = 300;
const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 font-semibold";

/** Buscar Venta Histórica: por número, cliente, fechas, estado o canal (mostrador o tienda online). */
export function BuscarVentas() {
  const [escrito, setEscrito] = useState({ numero: "", cliente: "" });
  const [filtros, setFiltros] = useState<FiltrosDeVentas>({
    numero: "",
    cliente: "",
    desde: "",
    hasta: "",
    estado: "",
    canal: "",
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

  const consulta = useBuscarVentas(filtros);
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;
  const cambiar = (cambios: Partial<FiltrosDeVentas>) => setFiltros({ ...filtros, ...cambios, pagina: 1 });
  const hayFiltros = Object.entries(filtros).some(([clave, valor]) => clave !== "pagina" && valor !== "");

  return (
    <section aria-labelledby="titulo-ventas" className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 id="titulo-ventas" className="font-serif text-3xl">
            Ventas
          </h1>
          <p className="text-ink-soft">
            Las del mostrador y las compras pagadas de la tienda online. Buscá una para ver su comprobante, anularla
            o marcar como retirada una compra online.
          </p>
        </div>
        <Link href="/panel/punto-venta" className={`${ENLACE} bg-terracotta text-white hover:bg-terracotta-dark`}>
          Nueva venta
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <CampoTexto
          etiqueta="Número de venta"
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
        <CampoTexto
          etiqueta="Desde"
          type="date"
          value={filtros.desde}
          error={error?.errores.desde?.[0]}
          onChange={(e) => cambiar({ desde: e.target.value })}
        />
        <CampoTexto
          etiqueta="Hasta"
          type="date"
          value={filtros.hasta}
          error={error?.errores.hasta?.[0]}
          onChange={(e) => cambiar({ hasta: e.target.value })}
        />
        <CampoSeleccion
          etiqueta="Estado"
          value={filtros.estado}
          error={error?.errores.estado?.[0]}
          onChange={(e) => cambiar({ estado: e.target.value as "" | EstadoVenta })}
        >
          <option value="">Todas</option>
          <option value="Activa">Activas</option>
          <option value="Anulada">Anuladas</option>
          <option value="PagadoPendienteDeRetiro">Pagadas, por retirar</option>
          <option value="Retirada">Retiradas</option>
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta="Canal"
          value={filtros.canal}
          error={error?.errores.canal?.[0]}
          onChange={(e) => cambiar({ canal: e.target.value as "" | CanalVenta })}
        >
          <option value="">Todos</option>
          <option value="Presencial">Mostrador</option>
          <option value="Online">Tienda online</option>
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
  consulta: ReturnType<typeof useBuscarVentas>;
  hayFiltros: boolean;
  paginaPedida: number;
  alCambiarPagina: (pagina: number) => void;
}) {
  if (consulta.isPending) return <Cargando texto="Buscando ventas…" />;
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
      <EstadoVacio titulo="No se encontraron ventas" texto="Probá con otro número, cliente o fecha, o quitá los filtros." />
    ) : (
      <EstadoVacio titulo="Todavía no hay ventas registradas" />
    );
  }

  return (
    <div className="flex flex-col gap-4" aria-busy={consulta.isFetching}>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Ventas encontradas</caption>
          <thead className="bg-paper text-ink-soft">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Venta</th>
              <th scope="col" className="px-4 py-3 font-semibold">Fecha</th>
              <th scope="col" className="px-4 py-3 font-semibold">Canal</th>
              <th scope="col" className="px-4 py-3 font-semibold">Cliente</th>
              <th scope="col" className="px-4 py-3 font-semibold">Medio de pago</th>
              <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((venta) => (
              <tr key={venta.id} className="hover:bg-paper">
                <td className="px-4 py-3">
                  <Link href={`/panel/ventas/${venta.id}`} className="font-semibold text-terracotta-text hover:underline">
                    N° {venta.numeroVenta}
                  </Link>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{formatearMomento(venta.fechaHora)} hs</td>
                <td className="px-4 py-3">{CANALES_DE_VENTA[venta.canalOrigen]}</td>
                <td className="px-4 py-3">{venta.cliente ?? "Consumidor final"}</td>
                <td className="px-4 py-3">{venta.medioPago ?? "—"}</td>
                <td className="px-4 py-3">
                  <Insignia tono={ESTADOS_DE_VENTA[venta.estado].tono}>
                    {ESTADOS_DE_VENTA[venta.estado].etiqueta}
                  </Insignia>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">{formatearPrecio(venta.total)}</td>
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
