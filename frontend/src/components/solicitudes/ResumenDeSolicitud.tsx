"use client";

import { formatearPrecio } from "@/lib/formatos";
import type { Estimacion } from "@/types/solicitudes";

interface Props {
  /** El precio que calculó el servidor; sin él todavía no hay nada para mostrar. */
  estimacion?: Estimacion;
  calculando: boolean;
  /** Si el pedido incluye torta, se muestra su peso y sus porciones. */
  conTorta: boolean;
  cubiertaEtiqueta?: string;
  /** Cómo se paga: la seña ahora y el resto al retirar. */
  aviso: string;
}

/** El precio del pedido, la seña y el resto. Todo lo que se ve acá lo calculó el servidor: la pantalla no calcula nada. */
export function ResumenDeSolicitud({
  estimacion,
  calculando,
  conTorta,
  cubiertaEtiqueta,
  aviso,
}: Props) {
  return (
    <section
      aria-labelledby="titulo-resumen"
      className="flex flex-col gap-3 rounded-xl border border-line bg-paper p-5"
    >
      <h2 id="titulo-resumen" className="font-serif text-2xl">
        Resumen
      </h2>

      {!estimacion ? (
        <p role="status" className="text-sm text-ink-soft">
          {calculando
            ? "Calculando el precio…"
            : "Completá los datos del pedido para ver el precio."}
        </p>
      ) : (
        <div aria-busy={calculando} className="flex flex-col gap-3">
          {conTorta && (
            <dl className="flex flex-col gap-1 text-sm">
              {cubiertaEtiqueta && (
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-soft">Cubierta</dt>
                  <dd className="font-semibold">{cubiertaEtiqueta}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Peso total</dt>
                <dd className="font-semibold">{estimacion.pesoTotalKg} kg</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Porciones estimadas</dt>
                <dd className="font-semibold">{estimacion.porcionesTotales}</dd>
              </div>
              {estimacion.precioBaseTorta !== null && (
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-soft">Precio por peso</dt>
                  <dd className="font-semibold">{formatearPrecio(estimacion.precioBaseTorta)}</dd>
                </div>
              )}
              {estimacion.agregadosTorta && (
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-soft">Decoración y mano de obra</dt>
                  <dd className="font-semibold">
                    {formatearPrecio(
                      estimacion.agregadosTorta.montoFijoCubierta + estimacion.agregadosTorta.manoObra,
                    )}
                  </dd>
                </div>
              )}
            </dl>
          )}

          {estimacion.items.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm">
              {estimacion.items.map((item) => (
                <li key={item.productoId} className="flex justify-between gap-4">
                  <span>
                    {item.cantidad} × {item.nombre}
                  </span>
                  <span className="font-semibold whitespace-nowrap">
                    {formatearPrecio(item.subtotal)}
                  </span>
                </li>
              ))}
              {estimacion.subtotalMesaDulce !== null && (
                <li className="flex justify-between gap-4 border-t border-line pt-1">
                  <span className="text-ink-soft">Subtotal de mesa dulce</span>
                  <span className="font-semibold whitespace-nowrap">
                    {formatearPrecio(estimacion.subtotalMesaDulce)}
                  </span>
                </li>
              )}
            </ul>
          )}

          {estimacion.totalEstimado !== null && (
            <div className="flex items-baseline justify-between gap-4 border-t-2 border-line-strong pt-3">
              <span className="font-semibold">Total</span>
              <span className="font-serif text-2xl">
                {formatearPrecio(estimacion.totalEstimado)}
              </span>
            </div>
          )}
          {estimacion.senaEstimada !== null && (
            <dl className="flex flex-col gap-1 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Seña que pagás al comprar</dt>
                <dd className="font-semibold">{formatearPrecio(estimacion.senaEstimada)}</dd>
              </div>
              {estimacion.saldoEstimado !== null && (
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-soft">Resto, al retirar</dt>
                  <dd className="font-semibold">{formatearPrecio(estimacion.saldoEstimado)}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      )}

      <p className="text-sm text-ink-soft">{aviso}</p>
    </section>
  );
}
