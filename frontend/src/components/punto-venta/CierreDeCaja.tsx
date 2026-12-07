"use client";

import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { rutaDelPdfDelCierre, useCajaDeHoy, useConfirmarCierre } from "@/hooks/usePuntoDeVenta";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFechaLarga, formatearPrecio } from "@/lib/formatos";
import type { CierreRegistrado, ResumenDeCaja } from "@/types/punto-venta";

/** Generar Cierre de Caja Diario: el resumen del día por medio de pago, para revisarlo y cerrarlo. */
export function CierreDeCaja() {
  const caja = useCajaDeHoy();
  const confirmar = useConfirmarCierre();
  const [confirmando, setConfirmando] = useState(false);
  const [recienCerrada, setRecienCerrada] = useState(false);

  return (
    <section aria-labelledby="titulo-cierre" className="flex max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 id="titulo-cierre" className="font-serif text-3xl">
          Cierre de caja
        </h1>
        <p className="text-ink-soft">
          Lo cobrado en el mostrador (ventas, señas y saldos de pedidos), separado por medio de pago.
        </p>
      </header>

      {caja.isPending ? (
        <Cargando texto="Calculando la caja del día…" />
      ) : caja.isError ? (
        <EstadoError
          mensajes={comoErrorDeApi(caja.error).mensajes}
          alReintentar={comoErrorDeApi(caja.error).status === 403 ? undefined : () => void caja.refetch()}
        />
      ) : caja.data.cerrado ? (
        <CajaCerrada cierre={caja.data.cierre} recienCerrada={recienCerrada} />
      ) : (
        <>
          <Resumen resumen={caja.data.resumen} />
          <div>
            <Boton onClick={() => setConfirmando(true)}>Confirmar cierre de caja</Boton>
          </div>
          <Dialogo
            abierto={confirmando}
            titulo="¿Confirmar el cierre de caja?"
            bloqueado={confirmar.isPending}
            alCerrar={() => {
              setConfirmando(false);
              confirmar.reset();
            }}
          >
            <p>
              Se registra el cierre de hoy por {formatearPrecio(caja.data.resumen.totalGeneral)}. Una vez confirmado no
              se puede modificar, y las ventas que incluye ya no se pueden anular. Lo que se cobre después queda para el
              próximo cierre.
            </p>
            {confirmar.isError && <Alerta tono="error" mensajes={comoErrorDeApi(confirmar.error).mensajes} />}
            <div className="flex flex-wrap justify-end gap-3">
              <Boton
                variante="secundario"
                disabled={confirmar.isPending}
                onClick={() => {
                  setConfirmando(false);
                  confirmar.reset();
                }}
              >
                Volver
              </Boton>
              <Boton
                cargando={confirmar.isPending}
                onClick={() =>
                  confirmar.mutate(undefined, {
                    onSuccess: () => {
                      setConfirmando(false);
                      setRecienCerrada(true);
                    },
                  })
                }
              >
                Confirmar cierre
              </Boton>
            </div>
          </Dialogo>
        </>
      )}
    </section>
  );
}

function CajaCerrada({ cierre, recienCerrada }: { cierre: CierreRegistrado; recienCerrada: boolean }) {
  return (
    <>
      <Alerta tono={recienCerrada ? "exito" : "info"}>
        {recienCerrada
          ? `El cierre de caja quedó registrado a las ${cierre.hora} hs.`
          : `El cierre de caja de hoy ya fue registrado por ${cierre.realizadoPor} a las ${cierre.hora} hs.`}
      </Alerta>
      <Resumen resumen={cierre} />
      <div>
        <a
          href={rutaDelPdfDelCierre(cierre.id)}
          download
          className="inline-flex min-h-11 items-center justify-center rounded-4xl border border-input bg-card px-5 py-2 text-sm font-semibold hover:bg-secondary"
        >
          Descargar comprobante (PDF)
        </a>
      </div>
    </>
  );
}

function Resumen({ resumen }: { resumen: ResumenDeCaja }) {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-lg first-letter:uppercase">{formatearFechaLarga(resumen.fecha)}</p>
      {resumen.desde && (
        <Alerta tono="info">
          Quedaron días sin cerrar: este cierre incluye lo cobrado desde el {formatearFechaLarga(resumen.desde)}.
        </Alerta>
      )}
      {resumen.cantidadCobros === 0 && (
        <Alerta tono="info">
          No se registraron movimientos en el día de hoy. Igual podés registrar el cierre en cero.
        </Alerta>
      )}

      <section aria-labelledby="titulo-medios" className="rounded-2xl border border-border bg-card p-5">
        <h2 id="titulo-medios" className="mb-3 font-serif text-xl">
          Por medio de pago
        </h2>
        <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2">
          <dt>Efectivo</dt>
          <dd className="text-right">{formatearPrecio(resumen.totalEfectivo)}</dd>
          <dt>Transferencia</dt>
          <dd className="text-right">{formatearPrecio(resumen.totalTransferencia)}</dd>
          <dt>QR</dt>
          <dd className="text-right">{formatearPrecio(resumen.totalQR)}</dd>
          <dt className="border-t border-border pt-2 text-xl font-semibold">Total cobrado</dt>
          <dd className="border-t border-border pt-2 text-right text-xl font-semibold">
            {formatearPrecio(resumen.totalGeneral)}
          </dd>
        </dl>
      </section>

      {resumen.conceptos.length > 0 && (
        <section aria-labelledby="titulo-conceptos" className="rounded-2xl border border-border bg-card p-5">
          <h2 id="titulo-conceptos" className="mb-3 font-serif text-xl">
            Por concepto
          </h2>
          <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2">
            {resumen.conceptos.map((concepto) => (
              <div key={concepto.nombre} className="contents">
                <dt>
                  {concepto.nombre} <span className="text-ink-soft">({concepto.cantidad})</span>
                </dt>
                <dd className="text-right">{formatearPrecio(concepto.monto)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 rounded-2xl bg-muted p-5 text-sm">
        <dt>Descuentos aplicados en ventas</dt>
        <dd className="text-right">{formatearPrecio(resumen.totalDescuentos)}</dd>
        <dt>
          Cobrado online (billetera virtual)
          <span className="block text-xs text-ink-soft">Se informa como referencia: no forma parte del cierre.</span>
        </dt>
        <dd className="text-right">{formatearPrecio(resumen.totalOnline)}</dd>
      </dl>
    </div>
  );
}
