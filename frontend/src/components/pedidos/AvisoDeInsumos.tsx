"use client";

import Link from "next/link";
import { usePedidosConAvisosDeInsumos } from "@/hooks/usePedidos";
import { formatearDiaYHora } from "@/lib/formatos";

/**
 * Aviso del inicio del panel: los pedidos en curso con insumos que faltan o reservados en lotes
 * que vencen antes del retiro (lo decide el servidor). Si no hay ninguno, no ocupa lugar.
 */
export function AvisoDeInsumos() {
  const { data } = usePedidosConAvisosDeInsumos();
  if (!data || data.length === 0) return null;

  return (
    <section
      aria-labelledby="titulo-avisos-insumos"
      className="flex flex-col gap-3 rounded-2xl border border-amber-text/40 bg-butter p-5 sm:col-span-2"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="titulo-avisos-insumos" className="font-serif text-xl">
          Pedidos con insumos para revisar
        </h2>
        <p className="text-sm text-ink-soft">Insumos que faltan o que vencen antes del día de retiro.</p>
      </div>
      <ul className="flex flex-col divide-y divide-border">
        {data.map((pedido) => (
          <li key={pedido.pedidoId} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0">
            <Link href={`/panel/pedidos/${pedido.pedidoId}`} className="font-semibold text-ink underline">
              Pedido N° {pedido.numero} · retiro {formatearDiaYHora(pedido.fechaRetiro)}
            </Link>
            {pedido.avisos.map((aviso) => (
              <span key={aviso} className="text-sm text-ink">
                {aviso}
              </span>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
