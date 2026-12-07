import { formatearFecha, formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { InsumoFicha } from "@/types/inventario";
import { formatearCantidad } from "./cantidades";
import { SituacionDeLote } from "./SituacionDeLote";

/** Los lotes del insumo que todavía tienen saldo, del que vence antes al último. */
export function LotesDelInsumo({ ficha }: { ficha: InsumoFicha }) {
  const sigla = ficha.unidad.sigla;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-lotes">
      <h2 id="titulo-lotes" className="font-serif text-2xl">
        Lotes con saldo
      </h2>
      {ficha.lotes.length === 0 ? (
        <p className="text-ink-soft">
          No hay lotes con saldo. Registrá una entrada de lote para cargar stock.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Lotes del insumo</caption>
            <thead className="bg-muted text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Ingreso
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Vencimiento
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Queda
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Precio de compra
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Proveedor
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ficha.lotes.map((lote) => (
                <tr key={lote.id} className={lote.situacion === "Vencido" ? "bg-error-bg/40" : undefined}>
                  <td className="px-4 py-3">{formatearMomento(lote.fechaIngreso)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{formatearFecha(lote.fechaVencimiento, "Sin vencimiento")}</span>
                      <SituacionDeLote situacion={lote.situacion} diasParaVencer={lote.diasParaVencer} />
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {formatearCantidad(lote.cantidadRestante, sigla)}{" "}
                    <span className="text-ink-soft">de {formatearCantidad(lote.cantidadInicial, sigla)}</span>
                  </td>
                  <td className="px-4 py-3">
                    {formatearPrecio(lote.precioUnitarioCompra)} / {sigla}
                  </td>
                  <td className="px-4 py-3">{lote.proveedor?.nombre ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
