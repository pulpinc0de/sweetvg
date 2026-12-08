"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useAlVolverALaPagina } from "@/hooks/useAlVolverALaPagina";
import {
  clavePedido,
  useCancelarPedido,
  usePagarSaldo,
  usePagarSena,
  usePedido,
  useVerificarPago,
} from "@/hooks/useSolicitudes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { PedidoPropio } from "@/types/solicitudes";

const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-5 py-2 text-sm font-semibold transition-colors";
const ENLACE_PRIMARIO = `${ENLACE} bg-terracotta text-white hover:bg-terracotta-dark`;
const ENLACE_SECUNDARIO = `${ENLACE} border border-input bg-card text-ink hover:bg-secondary`;

const irA = (url: string) => window.location.assign(url);

/**
 * Si vuelve de MercadoPago con "atrás" sin pagar, la pantalla deja el "Yendo a MercadoPago…", se
 * cierra la confirmación y se vuelve a pedir el pedido al servidor (por si el pago quedó en espera).
 */
function useVolverSinPagar(
  pedidoId: string,
  reiniciarPago: () => void,
  setConfirmando: (abierto: boolean) => void,
) {
  const clienteDeConsultas = useQueryClient();
  useAlVolverALaPagina(() => {
    reiniciarPago();
    setConfirmando(false);
    void clienteDeConsultas.invalidateQueries({ queryKey: clavePedido(pedidoId) });
  });
}

export function DetalleDePedidoPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <DetalleDePedido id={id} />;
}

interface Props {
  id: string;
  /** A dónde ir para pagar. Por defecto, la dirección del checkout de la billetera virtual. */
  alRedirigir?: (url: string) => void;
}

/**
 * Un pedido propio: cómo va, cuánto se pagó y, si la seña todavía no se acreditó, su pago (a la
 * vuelta de MercadoPago, mientras se confirma, o para reintentarlo). Todo lo calcula y decide el servidor.
 */
export function DetalleDePedido({ id, alRedirigir = irA }: Props) {
  const consulta = usePedido(id);

  if (consulta.isPending) return <Cargando texto="Buscando tu pedido…" />;
  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <EstadoError
        mensajes={error.mensajes}
        // Un pedido que no existe no se arregla reintentando.
        alReintentar={error.status === 404 ? undefined : () => void consulta.refetch()}
      />
    );
  }
  return <Contenido pedido={consulta.data} alRedirigir={alRedirigir} />;
}

function Contenido({
  pedido,
  alRedirigir,
}: {
  pedido: PedidoPropio;
  alRedirigir: (url: string) => void;
}) {
  const cancelado = pedido.estado === "Cancelado";
  const sena = pedido.sena;

  return (
    <section aria-labelledby="titulo-pedido" className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 id="titulo-pedido" className="font-serif text-3xl">
            Pedido N° {pedido.numero}
          </h1>
          <Insignia
            tono={cancelado ? "apagado" : pedido.estado === "PendienteDeSena" ? "aviso" : "ok"}
          >
            {pedido.estadoEtiqueta}
          </Insignia>
        </div>
        <p className="text-sm text-beige/80">{pedido.tipoEtiqueta}</p>
        {pedido.descripcion && <p className="font-semibold">{pedido.descripcion}</p>}
        {pedido.mensaje && <Alerta tono={cancelado ? "error" : "info"}>{pedido.mensaje}</Alerta>}
      </div>

      <dl className="grid gap-4 rounded-2xl border border-border bg-muted p-5 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-ink-soft">Retiro en el local</dt>
          <dd className="text-lg font-semibold">
            {pedido.fechaRetiro ? `${formatearMomento(pedido.fechaRetiro)} hs` : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Monto total</dt>
          <dd className="text-lg font-semibold">
            {formatearPrecio(pedido.montoTotal)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Abonado</dt>
          <dd className="text-lg font-semibold">{formatearPrecio(pedido.montoAbonado)}</dd>
        </div>
        {pedido.saldoPendiente !== null && pedido.saldoPendiente > 0 && !cancelado && (
          <div>
            <dt className="text-sm text-ink-soft">Saldo a pagar al retirar</dt>
            <dd className="text-lg font-semibold">{formatearPrecio(pedido.saldoPendiente)}</dd>
          </div>
        )}
        {pedido.fechaLimiteCancelacion && !cancelado && (
          <div>
            <dt className="text-sm text-ink-soft">Podés cancelar hasta</dt>
            <dd className="text-lg font-semibold">
              {formatearMomento(pedido.fechaLimiteCancelacion)} hs
            </dd>
          </div>
        )}
      </dl>

      {sena && <PagoDeSena pedido={pedido} sena={sena} alRedirigir={alRedirigir} />}
      {pedido.saldo && <PagoDeSaldo pedido={pedido} saldo={pedido.saldo} alRedirigir={alRedirigir} />}
      {/* Con la seña pagada, cancelar es posible solo dentro del plazo: lo decide el servidor. */}
      {!sena && pedido.cancelacion && (
        <div className="flex flex-col gap-2 rounded-2xl border border-border p-5">
          <h2 className="font-serif text-2xl">¿Necesitás cancelar el pedido?</h2>
          <p className="text-ink-soft">{pedido.cancelacion.aviso}</p>
          <CancelarPedido pedido={pedido} cancelacion={pedido.cancelacion} />
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Link href="/mis-pedidos" className={ENLACE_PRIMARIO}>
          Ver mis pedidos
        </Link>
        <Link href="/" className={ENLACE_SECUNDARIO}>
          Volver al inicio
        </Link>
      </div>
    </section>
  );
}

/** La seña que falta pagar: el plazo, el aviso de que no se reintegra y el pago con confirmación. */
function PagoDeSena({
  pedido,
  sena,
  alRedirigir,
}: {
  pedido: PedidoPropio;
  sena: NonNullable<PedidoPropio["sena"]>;
  alRedirigir: (url: string) => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const pagar = usePagarSena(pedido.id);
  const verificar = useVerificarPago(pedido.id);
  const error = pagar.error ? comoErrorDeApi(pagar.error) : null;
  const errorAlVerificar = verificar.error ? comoErrorDeApi(verificar.error) : null;
  const yendoAPagar = pagar.isPending || pagar.isSuccess;
  useVolverSinPagar(pedido.id, pagar.reset, setConfirmando);

  function confirmarPago() {
    pagar.mutate(undefined, { onSuccess: (cobro) => alRedirigir(cobro.urlPago) });
  }

  if (sena.esperandoConfirmacion) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border p-6 text-center">
        <Cargando texto="Estamos esperando la confirmación de tu pago…" />
        <p className="max-w-md text-ink-soft">
          No cierres esta página: apenas MercadoPago nos avise, vas a ver tu pedido confirmado.
        </p>
        <Alerta tono="error" mensajes={errorAlVerificar?.mensajes ?? []} />
        <Boton
          variante="secundario"
          cargando={verificar.isPending}
          onClick={() => verificar.mutate()}
        >
          Verificar el pago ahora
        </Boton>
        {pedido.cancelacion && <CancelarPedido pedido={pedido} cancelacion={pedido.cancelacion} />}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-serif text-2xl">Seña para reservar tu pedido</h2>
        <p className="text-ink-soft">
          Seña a pagar: <strong>{formatearPrecio(sena.monto)}</strong>
          {sena.fechaLimite && <> · Hasta el {formatearMomento(sena.fechaLimite)} hs</>}
        </p>
      </div>
      <Alerta tono="info">{sena.aviso}</Alerta>

      {sena.puedePagar ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-soft">
            El pago se hace en MercadoPago. Cuando se confirme, vas a ver tu pedido señado.
          </p>
          <Boton className="bg-ink text-beige hover:bg-ink-soft" onClick={() => setConfirmando(true)}>Pagar la seña</Boton>
        </div>
      ) : (
        <Alerta tono="error">El plazo para pagar la seña venció.</Alerta>
      )}

      {pedido.cancelacion && <CancelarPedido pedido={pedido} cancelacion={pedido.cancelacion} />}

      <Dialogo
        abierto={confirmando}
        titulo="Antes de pagar la seña"
        alCerrar={() => setConfirmando(false)}
        bloqueado={yendoAPagar}
      >
        <p>
          Vas a pagar <strong>{formatearPrecio(sena.monto)}</strong> de seña por el pedido N°{" "}
          {pedido.numero}.
        </p>
        <Alerta tono="info">{sena.aviso}</Alerta>
        <Alerta tono="error" mensajes={error?.mensajes ?? []} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" disabled={yendoAPagar} onClick={() => setConfirmando(false)}>
            Volver
          </Boton>
          <Boton cargando={yendoAPagar} onClick={confirmarPago}>
            {pagar.isSuccess ? "Yendo a MercadoPago…" : "Entiendo, ir a pagar"}
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}

/**
 * El saldo de un pedido listo para retirar: se puede pagar online (previa confirmación del monto)
 * o al retirarlo en el local. Mientras se confirma un pago, se espera y se puede verificar.
 */
function PagoDeSaldo({
  pedido,
  saldo,
  alRedirigir,
}: {
  pedido: PedidoPropio;
  saldo: NonNullable<PedidoPropio["saldo"]>;
  alRedirigir: (url: string) => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const pagar = usePagarSaldo(pedido.id);
  const verificar = useVerificarPago(pedido.id);
  const error = pagar.error ? comoErrorDeApi(pagar.error) : null;
  const errorAlVerificar = verificar.error ? comoErrorDeApi(verificar.error) : null;
  const yendoAPagar = pagar.isPending || pagar.isSuccess;
  useVolverSinPagar(pedido.id, pagar.reset, setConfirmando);

  if (saldo.esperandoConfirmacion) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border p-6 text-center">
        <Cargando texto="Estamos esperando la confirmación del pago del saldo…" />
        <p className="max-w-md text-ink-soft">
          Apenas MercadoPago nos avise, vas a ver tu pedido pago por completo.
        </p>
        <Alerta tono="error" mensajes={errorAlVerificar?.mensajes ?? []} />
        <Boton variante="secundario" cargando={verificar.isPending} onClick={() => verificar.mutate()}>
          Verificar el pago ahora
        </Boton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-serif text-2xl">Saldo para retirar tu pedido</h2>
        <p className="text-ink-soft">
          Saldo a pagar: <strong>{formatearPrecio(saldo.monto)}</strong>
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-soft">
          Podés pagarlo ahora en MercadoPago o al retirarlo en el local (efectivo, transferencia o QR).
        </p>
        {saldo.puedePagar && (
          <Boton className="bg-ink text-beige hover:bg-ink-soft" onClick={() => setConfirmando(true)}>
            Pagar el saldo
          </Boton>
        )}
      </div>

      <Dialogo
        abierto={confirmando}
        titulo="Antes de pagar el saldo"
        alCerrar={() => setConfirmando(false)}
        bloqueado={yendoAPagar}
      >
        <p>
          Vas a pagar <strong>{formatearPrecio(saldo.monto)}</strong>, el saldo del pedido N° {pedido.numero}. Con
          eso queda pago por completo y solo tenés que retirarlo.
        </p>
        <Alerta tono="error" mensajes={error?.mensajes ?? []} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" disabled={yendoAPagar} onClick={() => setConfirmando(false)}>
            Volver
          </Boton>
          <Boton
            cargando={yendoAPagar}
            onClick={() => pagar.mutate(undefined, { onSuccess: (cobro) => alRedirigir(cobro.urlPago) })}
          >
            {pagar.isSuccess ? "Yendo a MercadoPago…" : "Ir a pagar"}
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}

/**
 * Cancelar el pedido, previa confirmación. El aviso lo escribe el servidor según el caso: sin
 * cargo si todavía no pagó la seña, o con la seña sin reintegro si ya la pagó.
 */
function CancelarPedido({
  pedido,
  cancelacion,
}: {
  pedido: PedidoPropio;
  cancelacion: NonNullable<PedidoPropio["cancelacion"]>;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const cancelar = useCancelarPedido(pedido.id);
  const error = cancelar.error ? comoErrorDeApi(cancelar.error) : null;

  return (
    <>
      <div className="flex">
        <Boton variante="texto" onClick={() => setConfirmando(true)}>
          Cancelar pedido
        </Boton>
      </div>
      <Dialogo
        abierto={confirmando}
        titulo="¿Cancelar el pedido?"
        alCerrar={() => setConfirmando(false)}
        bloqueado={cancelar.isPending}
      >
        <p>
          Vas a cancelar el pedido N° {pedido.numero}.
        </p>
        <Alerta tono="info">{cancelacion.aviso}</Alerta>
        <Alerta tono="error" mensajes={error?.mensajes ?? []} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton
            variante="secundario"
            disabled={cancelar.isPending}
            onClick={() => setConfirmando(false)}
          >
            No, volver
          </Boton>
          <Boton variante="peligro" cargando={cancelar.isPending} onClick={() => cancelar.mutate(pedido.estado)}>
            Sí, cancelar el pedido
          </Boton>
        </div>
      </Dialogo>
    </>
  );
}
