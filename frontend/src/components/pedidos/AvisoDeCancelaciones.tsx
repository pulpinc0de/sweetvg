"use client";

import Link from "next/link";
import { useCanceladosPorClientes } from "@/hooks/usePedidos";
import { formatearDiaYHora, formatearMomento, formatearPrecio } from "@/lib/formatos";

/**
 * Aviso del inicio del panel: los pedidos que cancelaron los clientes en los últimos días (el
 * servidor decide cuáles). Si no hay ninguno (o no se pudo consultar), no ocupa lugar.
 */
export function AvisoDeCancelaciones() {
  const { data } = useCanceladosPorClientes();
  if (!data || data.length === 0) return null;

  return (
    <section
      aria-labelledby="titulo-cancelaciones"
      className="flex flex-col gap-3 rounded-2xl border border-error/40 bg-error-bg p-5 sm:col-span-2"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="titulo-cancelaciones" className="font-serif text-xl text-error">
          Pedidos cancelados por clientes
        </h2>
        <p className="text-sm text-ink-soft">Los de los últimos 7 días.</p>
      </div>
      <ul className="flex flex-col divide-y divide-error/20">
        {data.map((pedido) => (
          <li key={pedido.id} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0">
            <Link href={`/panel/pedidos/${pedido.id}`} className="font-semibold text-ink underline">
              Pedido N° {pedido.numero} · {pedido.cliente}
            </Link>
            <span className="text-sm text-ink">
              {pedido.tipoPedidoEtiqueta}. Queda libre el retiro del {formatearDiaYHora(pedido.fechaRetiro)}.{" "}
              {pedido.conSena
                ? `La seña de ${formatearPrecio(pedido.montoRetenido)} queda retenida.`
                : "Lo canceló sin cargo, antes de pagar la seña."}
            </span>
            <span className="text-xs text-ink-soft">
              Cancelado el {formatearMomento(pedido.fechaCancelacion)}
              {pedido.telefono ? ` · Teléfono ${pedido.telefono}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
