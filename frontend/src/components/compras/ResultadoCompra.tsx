"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useCompra, useVerificarPago } from "@/hooks/useCompras";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { Compra } from "@/types/compras";

const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-full px-5 py-2 text-sm font-semibold transition-colors";
const ENLACE_PRIMARIO = `${ENLACE} bg-terracotta text-white hover:bg-terracotta-dark`;
const ENLACE_SECUNDARIO = `${ENLACE} border border-input bg-card text-ink hover:bg-secondary`;

/**
 * MercadoPago agrega a la dirección de vuelta los datos del pago. Si el cliente toca "volver al
 * sitio" sin haber pagado, esos datos llegan vacíos (el texto "null").
 */
export function volvioSinPagar(parametros: Pick<URLSearchParams, "get">): boolean {
  return ["payment_id", "collection_id", "status", "collection_status"].some(
    (nombre) => parametros.get(nombre) === "null",
  );
}

export function ResultadoCompraPorRuta() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const sinPagar = volvioSinPagar(useSearchParams());

  // No hubo ningún pago que esperar: se lo lleva al carrito, que sigue como estaba.
  useEffect(() => {
    if (sinPagar) router.replace("/carrito");
  }, [sinPagar, router]);

  if (sinPagar) return <Cargando texto="Volviendo a tu carrito…" />;
  return <ResultadoCompra id={id} />;
}

/** Cómo quedó la compra después de pagar: el comprobante, la espera de la confirmación o el rechazo. */
export function ResultadoCompra({ id }: { id: string }) {
  const consulta = useCompra(id);

  if (consulta.isPending) return <Cargando texto="Buscando tu compra…" />;

  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <EstadoError
        mensajes={error.mensajes}
        // Una compra que no existe no se arregla reintentando.
        alReintentar={error.status === 404 ? undefined : () => void consulta.refetch()}
      />
    );
  }

  const compra = consulta.data;
  if (compra.estado === "PagadoPendienteDeRetiro" || compra.estado === "Retirada") {
    return <Comprobante compra={compra} />;
  }
  if (compra.pago?.estado === "Rechazado") return <PagoRechazado />;
  if (compra.esperandoConfirmacion) return <EsperandoConfirmacion compra={compra} />;
  return <SinConfirmacion id={id} />;
}

function Comprobante({ compra }: { compra: Compra }) {
  const retirada = compra.estado === "Retirada";
  return (
    <section aria-labelledby="titulo-comprobante" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 id="titulo-comprobante" className="font-serif text-3xl">
          {retirada ? "Compra retirada" : "¡Tu pago se confirmó!"}
        </h1>
        <Alerta tono="exito">
          Compra N° {compra.numeroVenta} · {formatearMomento(compra.fechaHora)}
        </Alerta>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Productos de la compra N° {compra.numeroVenta}</caption>
          <thead className="bg-muted text-ink-soft">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Producto</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Cantidad</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Precio unitario</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {compra.items.map((item) => (
              <tr key={`${item.nombre}-${item.presentacion}`} className="border-t border-border">
                <td className="px-4 py-3">
                  <span className="font-semibold">{item.nombre}</span>{" "}
                  <span className="text-ink-soft">({item.presentacion})</span>
                </td>
                <td className="px-4 py-3 text-right">{item.cantidad}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {formatearPrecio(item.precioUnitario)}
                </td>
                <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                  {formatearPrecio(item.subtotal)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {compra.descuentoCupon ? (
              <tr className="border-t border-border">
                <th scope="row" colSpan={3} className="px-4 py-3 text-right font-semibold">
                  Descuento del cupón
                </th>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  − {formatearPrecio(compra.descuentoCupon)}
                </td>
              </tr>
            ) : null}
            <tr className="border-t-2 border-input bg-muted">
              <th scope="row" colSpan={3} className="px-4 py-4 text-right text-base font-semibold">
                Total pagado
              </th>
              <td className="px-4 py-4 text-right font-serif text-2xl">
                {formatearPrecio(compra.montoTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <dl className="grid gap-4 rounded-2xl border border-border bg-muted p-5 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-ink-soft">{retirada ? "Retiro elegido" : "Retiro en el local"}</dt>
          <dd className="text-lg font-semibold">{formatearMomento(compra.fechaHoraRetiro)} hs</dd>
        </div>
        {compra.fechaHoraRetiroEfectivo && (
          <div>
            <dt className="text-sm text-ink-soft">Retirada el</dt>
            <dd className="text-lg font-semibold">{formatearMomento(compra.fechaHoraRetiroEfectivo)} hs</dd>
          </div>
        )}
        <div>
          <dt className="text-sm text-ink-soft">Medio de pago</dt>
          <dd className="text-lg font-semibold">{compra.pago?.medio ?? "—"}</dd>
        </div>
      </dl>

      {!retirada && (
        <div className="flex flex-col gap-1">
          <p className="rounded-xl bg-muted px-3 py-2 font-medium text-ink">
            Al retirar, mostrá esta página o el correo que te enviamos, o decí tu número de compra: N°{" "}
            {compra.numeroVenta}.
          </p>
          <p className="text-ink-soft">Todo se retira en el local: no hacemos envíos.</p>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Link href="/" className={ENLACE_PRIMARIO}>
          Seguir mirando productos
        </Link>
        {retirada && (
          <Link href="/cuenta/historial" className={ENLACE_SECUNDARIO}>
            Volver al historial
          </Link>
        )}
      </div>
    </section>
  );
}

function EsperandoConfirmacion({ compra }: { compra: Compra }) {
  return (
    <section className="flex flex-col items-center gap-4 py-12 text-center">
      <Cargando texto="Estamos esperando la confirmación de tu pago…" />
      <p className="max-w-md text-ink-soft">
        Compra N° {compra.numeroVenta}. No cierres esta página: apenas MercadoPago nos avise, vas a
        ver tu comprobante.
      </p>
    </section>
  );
}

/** Pasó el tiempo de espera y no hubo novedades: se puede verificar a mano o volver al carrito. */
function SinConfirmacion({ id }: { id: string }) {
  const verificar = useVerificarPago(id);
  const error = verificar.error ? comoErrorDeApi(verificar.error) : null;

  return (
    <section className="flex flex-col items-center gap-4 py-12 text-center">
      <h1 className="font-serif text-3xl">Todavía no recibimos la confirmación</h1>
      <p className="max-w-md text-ink-soft">
        Si ya pagaste, puede demorar unos minutos. Podés pedirnos que lo verifiquemos ahora, o
        volver al carrito para intentar de nuevo.
      </p>
      {verificar.isSuccess && (
        <Alerta tono="info">Todavía no hay novedades de MercadoPago. Probá de nuevo en unos minutos.</Alerta>
      )}
      <Alerta tono="error" mensajes={error?.mensajes ?? []} />
      <div className="flex flex-wrap justify-center gap-3">
        <Boton cargando={verificar.isPending} onClick={() => verificar.mutate()}>
          Verificar el pago
        </Boton>
        <Link href="/carrito" className={ENLACE_SECUNDARIO}>
          Volver al carrito
        </Link>
      </div>
    </section>
  );
}

function PagoRechazado() {
  return (
    <section className="flex flex-col items-center gap-4 py-12 text-center">
      <h1 className="font-serif text-3xl">No pudimos cobrar el pago</h1>
      <p className="max-w-md text-ink-soft">
        MercadoPago no aprobó el pago, así que no se hizo ningún cobro y tu carrito sigue como
        estaba. Podés volver a intentarlo con otro medio de pago.
      </p>
      <Link href="/carrito" className={ENLACE_PRIMARIO}>
        Volver al carrito
      </Link>
    </section>
  );
}
