import { Insignia } from "@/components/ui/Insignia";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { ComprobanteDeVenta as Comprobante, CuponAplicado } from "@/types/punto-venta";
import { CANALES_DE_VENTA, ESTADOS_DE_VENTA } from "./estadoDeVenta";

/** El comprobante digital de una venta del mostrador o de una compra online. Todos los montos los calculó el servidor. */
export function ComprobanteDeVenta({ venta }: { venta: Comprobante }) {
  const { pago } = venta;
  return (
    <article
      aria-label={`Comprobante de la venta N° ${venta.numeroVenta}`}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-serif text-2xl">Venta N° {venta.numeroVenta}</p>
          <p className="text-sm text-ink-soft">{formatearMomento(venta.fechaHora)} hs</p>
        </div>
        <Insignia tono={ESTADOS_DE_VENTA[venta.estado].tono}>{ESTADOS_DE_VENTA[venta.estado].etiqueta}</Insignia>
      </header>

      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[10rem_1fr]">
        <dt className="text-ink-soft">Canal</dt>
        <dd>{CANALES_DE_VENTA[venta.canalOrigen]}</dd>
        <dt className="text-ink-soft">Cliente</dt>
        <dd>{venta.cliente?.nombre ?? "Consumidor final"}</dd>
        {venta.fechaHoraRetiro && (
          <>
            <dt className="text-ink-soft">Retiro elegido</dt>
            <dd>{formatearMomento(venta.fechaHoraRetiro)} hs</dd>
          </>
        )}
        {venta.fechaHoraRetiroEfectivo && (
          <>
            <dt className="text-ink-soft">Retirada el</dt>
            <dd>{formatearMomento(venta.fechaHoraRetiroEfectivo)} hs</dd>
          </>
        )}
        {venta.atendidoPor && (
          <>
            <dt className="text-ink-soft">Atendió</dt>
            <dd>{venta.atendidoPor}</dd>
          </>
        )}
      </dl>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Productos vendidos</caption>
          <thead className="text-ink-soft">
            <tr>
              <th scope="col" className="py-2 font-semibold">Producto</th>
              <th scope="col" className="py-2 text-right font-semibold">Cant.</th>
              <th scope="col" className="py-2 text-right font-semibold">Precio</th>
              <th scope="col" className="py-2 text-right font-semibold">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {venta.lineas.map((linea) => (
              <tr key={linea.modalidadId}>
                <td className="py-2">
                  {linea.producto} <span className="text-ink-soft">({linea.presentacion})</span>
                </td>
                <td className="py-2 text-right">{linea.cantidad}</td>
                <td className="py-2 text-right whitespace-nowrap">{formatearPrecio(linea.precioUnitario)}</td>
                <td className="py-2 text-right whitespace-nowrap">{formatearPrecio(linea.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 border-t border-border pt-3">
        <dt className="text-ink-soft">Subtotal</dt>
        <dd className="text-right">{formatearPrecio(venta.subtotal)}</dd>
        {venta.porcentajeDescuento !== null && (
          <>
            <dt className="text-ink-soft">
              Descuento {venta.porcentajeDescuento}%
              {venta.motivoDescuento && <span className="block text-xs">Motivo: {venta.motivoDescuento}</span>}
              {venta.autorizoDescuento && (
                <span className="block text-xs">Autorizó: {venta.autorizoDescuento}</span>
              )}
            </dt>
            <dd className="text-right">− {formatearPrecio(venta.montoDescuento)}</dd>
          </>
        )}
        {venta.cupon && <LineaDeCupon cupon={venta.cupon} />}
        <dt className="text-lg font-semibold">Total</dt>
        <dd className="text-right text-lg font-semibold">{formatearPrecio(venta.total)}</dd>
        {pago && (
          <>
            <dt className="text-ink-soft">Pagó con</dt>
            <dd className="text-right">{pago.medio}</dd>
            {pago.montoRecibido !== null && (
              <>
                <dt className="text-ink-soft">Dinero recibido</dt>
                <dd className="text-right">{formatearPrecio(pago.montoRecibido)}</dd>
                <dt className="font-semibold">Vuelto</dt>
                <dd className="text-right font-semibold">{formatearPrecio(pago.vuelto)}</dd>
              </>
            )}
            {pago.comprobante && (
              <>
                <dt className="text-ink-soft">Número de operación</dt>
                <dd className="text-right">{pago.comprobante}</dd>
              </>
            )}
          </>
        )}
      </dl>
    </article>
  );
}

/** El descuento del cupón de la campaña, tal como lo calculó el servidor. */
export function LineaDeCupon({ cupon }: { cupon: CuponAplicado }) {
  return (
    <>
      <dt className="text-ink-soft">
        Cupón {cupon.codigo} ({cupon.porcentaje.toLocaleString("es-AR")}% en {cupon.vale})
      </dt>
      <dd className="text-right">− {formatearPrecio(cupon.monto)}</dd>
    </>
  );
}
