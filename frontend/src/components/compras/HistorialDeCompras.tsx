"use client";

import Link from "next/link";
import { useState } from "react";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { ORDEN_POR_DEFECTO, type OrdenDeLista, SelectorDeOrden } from "@/components/ui/SelectorDeOrden";
import { useHistorialDeCompras } from "@/hooks/useCompras";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";

/**
 * Lo que el cliente ya retiró: compras de vidriera y pedidos personalizados entregados, por fecha
 * de compra o de retiro (lo más reciente primero). El orden, el resumen y los montos los arma el servidor.
 */
export function HistorialDeCompras() {
  const [orden, setOrden] = useState<OrdenDeLista>(ORDEN_POR_DEFECTO);
  return (
    <div className="flex flex-col gap-4">
      <SelectorDeOrden valor={orden} alCambiar={setOrden} />
      <ListaDeCompras orden={orden} />
    </div>
  );
}

function ListaDeCompras({ orden }: { orden: OrdenDeLista }) {
  const consulta = useHistorialDeCompras(orden);

  if (consulta.isPending) return <Cargando texto="Buscando tus compras…" sobreFondoOscuro />;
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
        texto="Cuando retires una compra o un pedido en el local, lo vas a ver acá."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3" aria-busy={consulta.isFetching}>
      {compras.map((compra) => (
        <li key={`${compra.origen}-${compra.id}`}>
          <Link
            href={compra.origen === "Pedido" ? `/pedido/${compra.id}` : `/compra/${compra.id}`}
            className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4 hover:bg-secondary sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <span className="flex flex-col gap-0.5">
              <span className="text-sm text-ink-soft">
                {compra.tipo} · N° {compra.numero} · {compra.origen === "Pedido" ? "Pedido" : "Comprada"} el{" "}
                {formatearMomento(compra.fechaHora)} hs
                {compra.fechaHoraRetiroEfectivo ? (
                  <>
                    {" "}
                    · {compra.origen === "Pedido" ? "Entregado" : "Retirada"} el{" "}
                    {formatearMomento(compra.fechaHoraRetiroEfectivo)} hs
                  </>
                ) : (
                  compra.fechaHoraRetiro && <> · Retiro: {formatearMomento(compra.fechaHoraRetiro)} hs</>
                )}
              </span>
              <span className="font-semibold">{compra.resumen}</span>
              {compra.pagos.length > 0 && (
                <span className="text-sm text-ink-soft">
                  {compra.pagos
                    .map((pago) => `${pago.concepto}: ${formatearPrecio(pago.monto)} (${pago.medio})`)
                    .join(" · ")}
                </span>
              )}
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
