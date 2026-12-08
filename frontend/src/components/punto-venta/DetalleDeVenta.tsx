"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useAnularVenta, useDetalleDeVenta, useMarcarRetirada } from "@/hooks/usePuntoDeVenta";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import { ComprobanteDeVenta } from "./ComprobanteDeVenta";

export function DetalleDeVentaPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <DetalleDeVenta id={id} />;
}

/**
 * El comprobante de una venta: la del mostrador se puede anular; la compra online pagada se marca
 * como retirada cuando el cliente la busca en el local.
 */
export function DetalleDeVenta({ id }: { id: string }) {
  const consulta = useDetalleDeVenta(id);
  const anular = useAnularVenta(id);
  const retirar = useMarcarRetirada(id);
  const [confirmando, setConfirmando] = useState(false);
  const [anulada, setAnulada] = useState(false);
  const [confirmandoRetiro, setConfirmandoRetiro] = useState(false);
  const [retirada, setRetirada] = useState(false);

  function cerrarRetiro() {
    setConfirmandoRetiro(false);
    retirar.reset();
  }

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
          {retirada && (
            <Alerta tono="exito">La compra quedó como retirada. El cliente la ve en su historial de compras.</Alerta>
          )}
          <ComprobanteDeVenta venta={consulta.data} />
          {consulta.data.retirable && (
            <div>
              <Boton onClick={() => setConfirmandoRetiro(true)}>Marcar como retirada</Boton>
            </div>
          )}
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
            abierto={confirmandoRetiro}
            titulo="¿El cliente retiró la compra?"
            bloqueado={retirar.isPending}
            alCerrar={cerrarRetiro}
          >
            <p>
              La compra online N° {consulta.data.numeroVenta} queda como retirada y pasa al historial de compras del
              cliente. No se puede deshacer.
            </p>
            {retirar.isError && <Alerta tono="error" mensajes={comoErrorDeApi(retirar.error).mensajes} />}
            <div className="flex flex-wrap justify-end gap-3">
              <Boton variante="secundario" disabled={retirar.isPending} onClick={cerrarRetiro}>
                Volver
              </Boton>
              <Boton
                cargando={retirar.isPending}
                onClick={() =>
                  retirar.mutate(undefined, {
                    onSuccess: () => {
                      setConfirmandoRetiro(false);
                      setRetirada(true);
                    },
                  })
                }
              >
                Sí, la retiró
              </Boton>
            </div>
          </Dialogo>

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
