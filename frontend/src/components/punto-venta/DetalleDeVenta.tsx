"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useAnularVenta, useDetalleDeVenta } from "@/hooks/usePuntoDeVenta";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import { ComprobanteDeVenta } from "./ComprobanteDeVenta";

export function DetalleDeVentaPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <DetalleDeVenta id={id} />;
}

/** El comprobante de una venta del mostrador, con la opción de anularla. */
export function DetalleDeVenta({ id }: { id: string }) {
  const consulta = useDetalleDeVenta(id);
  const anular = useAnularVenta(id);
  const [confirmando, setConfirmando] = useState(false);
  const [anulada, setAnulada] = useState(false);

  return (
    <section className="flex max-w-2xl flex-col gap-6">
      <Link href="/panel/ventas" className="text-sm font-semibold text-terracotta-text hover:underline">
        ← Volver a las ventas
      </Link>

      {!consulta.data && !consulta.isError ? (
        <Cargando texto="Cargando la venta…" />
      ) : !consulta.data ? (
        <EstadoError
          mensajes={comoErrorDeApi(consulta.error).mensajes}
          alReintentar={
            comoErrorDeApi(consulta.error).status === 404 ? undefined : () => void consulta.refetch()
          }
        />
      ) : (
        <>
          {anulada && (
            <Alerta tono="exito">La venta quedó anulada y los productos volvieron a la vidriera.</Alerta>
          )}
          <ComprobanteDeVenta venta={consulta.data} />
          {consulta.data.anulable ? (
            <div>
              <Boton variante="peligro" onClick={() => setConfirmando(true)}>
                Anular venta
              </Boton>
            </div>
          ) : (
            consulta.data.estado === "Activa" &&
            consulta.data.motivoNoAnulable && <Alerta tono="info">{consulta.data.motivoNoAnulable}</Alerta>
          )}

          <Dialogo
            abierto={confirmando}
            titulo="¿Anular esta venta?"
            bloqueado={anular.isPending}
            alCerrar={() => {
              setConfirmando(false);
              anular.reset();
            }}
          >
            <p>
              La venta N° {consulta.data.numeroVenta} por {formatearPrecio(consulta.data.total)} queda anulada y no
              cuenta en la caja del día. Los productos vuelven al stock de la vidriera. No se puede deshacer.
            </p>
            {anular.isError && <Alerta tono="error" mensajes={comoErrorDeApi(anular.error).mensajes} />}
            <div className="flex flex-wrap justify-end gap-3">
              <Boton
                variante="secundario"
                disabled={anular.isPending}
                onClick={() => {
                  setConfirmando(false);
                  anular.reset();
                }}
              >
                Volver
              </Boton>
              <Boton
                variante="peligro"
                cargando={anular.isPending}
                onClick={() =>
                  anular.mutate(undefined, {
                    onSuccess: () => {
                      setConfirmando(false);
                      setAnulada(true);
                    },
                  })
                }
              >
                Aceptar anulación
              </Boton>
            </div>
          </Dialogo>
        </>
      )}
    </section>
  );
}
