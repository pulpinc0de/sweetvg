"use client";

import Link from "next/link";
import { useState } from "react";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { ORDEN_POR_DEFECTO, type OrdenDeLista, SelectorDeOrden } from "@/components/ui/SelectorDeOrden";
import { useMisPedidos } from "@/hooks/useSolicitudes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { PedidoPropio } from "@/types/solicitudes";

const ENLACE_PRIMARIO =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 font-semibold bg-terracotta text-white hover:bg-terracotta-dark";
const ENLACE_SECUNDARIO =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 font-semibold border border-line-strong bg-white text-ink hover:bg-paper";

type Tono = "ok" | "apagado" | "aviso";

const RUTA_DE_DETALLE: Record<PedidoPropio["tipo"], string> = {
  Solicitud: "/solicitud",
  Pedido: "/pedido",
  Compra: "/compra",
};

/** A dónde lleva cada fila: la solicitud, el pedido o la compra tienen su propia pantalla de detalle. */
function destinoDe(pedido: PedidoPropio): string {
  return `${RUTA_DE_DETALLE[pedido.tipo]}/${pedido.id}`;
}

/** El estado de un pedido confirmado: lo que espera el cliente se ve distinto de lo ya cancelado. */
function tonoDe(estado: string): Tono {
  if (estado === "Pendiente" || estado === "PendienteDeSena") return "aviso";
  if (estado === "Rechazada" || estado === "Vencida" || estado === "Cancelado") return "apagado";
  return "ok";
}

/**
 * "Mis Pedidos": las solicitudes y las compras del cliente que siguen en curso, por fecha de
 * compra o de retiro (lo más reciente primero). El orden lo aplica el servidor.
 */
export function MisPedidos() {
  const [orden, setOrden] = useState<OrdenDeLista>(ORDEN_POR_DEFECTO);
  return (
    <div className="flex flex-col gap-4">
      <SelectorDeOrden valor={orden} alCambiar={setOrden} />
      <ListaDeMisPedidos orden={orden} />
    </div>
  );
}

function ListaDeMisPedidos({ orden }: { orden: OrdenDeLista }) {
  const consulta = useMisPedidos(orden);

  if (consulta.isPending) return <Cargando texto="Buscando tus pedidos…" />;
  if (consulta.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  }

  const pedidos = consulta.data;
  if (pedidos.length === 0) {
    return (
      <EstadoVacio
        titulo="No tenés pedidos ni compras activas en este momento."
        texto="Cuando hagas una solicitud o una compra, la vas a ver acá."
        accion={
          <Link href="/" className={ENLACE_PRIMARIO}>
            Ver la tienda
          </Link>
        }
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3" aria-busy={consulta.isFetching}>
      {pedidos.map((pedido) => (
        <li key={`${pedido.tipo}-${pedido.id}`} className="rounded-xl border border-line bg-white">
          <Link
            href={destinoDe(pedido)}
            className="flex flex-col gap-3 rounded-xl p-4 hover:bg-paper"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-serif text-xl">
                {pedido.tipoEtiqueta} · N° {pedido.numero}
              </span>
              <Insignia tono={tonoDe(pedido.estado)}>{pedido.estadoEtiqueta}</Insignia>
            </div>

            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-ink-soft">{pedido.tipo === "Solicitud" ? "Pedido el" : "Comprado el"}</dt>
                <dd className="font-semibold">{formatearMomento(pedido.fechaCompra)} hs</dd>
              </div>
              <div>
                <dt className="text-ink-soft">Retiro</dt>
                <dd className="font-semibold">
                  {pedido.fechaRetiro ? `${formatearMomento(pedido.fechaRetiro)} hs` : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-ink-soft">Monto total</dt>
                <dd className="font-semibold">
                  {pedido.montoTotal === null ? "A confirmar" : formatearPrecio(pedido.montoTotal)}
                </dd>
              </div>
              <div>
                <dt className="text-ink-soft">Abonado</dt>
                <dd className="font-semibold">{formatearPrecio(pedido.montoAbonado)}</dd>
              </div>
              {pedido.saldoPendiente !== null && (
                <div>
                  <dt className="text-ink-soft">Saldo a pagar al retirar</dt>
                  <dd className="font-semibold">{formatearPrecio(pedido.saldoPendiente)}</dd>
                </div>
              )}
              {pedido.fechaLimiteCancelacion && (
                <div>
                  <dt className="text-ink-soft">Podés cancelar hasta</dt>
                  <dd className="font-semibold">
                    {formatearMomento(pedido.fechaLimiteCancelacion)} hs
                  </dd>
                </div>
              )}
            </dl>

            {pedido.mensaje && <p className="text-sm text-ink-soft">{pedido.mensaje}</p>}
          </Link>
          {(pedido.puedeReenviar || pedido.reenviadaComo || pedido.sena?.puedePagar) && (
            <div className="flex flex-wrap gap-3 px-4 pb-4">
              {pedido.sena?.puedePagar && (
                <Link href={destinoDe(pedido)} className={ENLACE_PRIMARIO}>
                  Pagar la seña · {formatearPrecio(pedido.sena.monto)}
                </Link>
              )}
              {pedido.puedeReenviar && (
                <Link href={`/solicitud/${pedido.id}/reenviar`} className={ENLACE_PRIMARIO}>
                  Reenviar solicitud
                </Link>
              )}
              {pedido.reenviadaComo && (
                <Link href={`/solicitud/${pedido.reenviadaComo.id}`} className={ENLACE_SECUNDARIO}>
                  Ver la solicitud N° {pedido.reenviadaComo.numero}
                </Link>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
