"use client";

import { type FormEvent, useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useEstadoDeCobro, useRegistrarCobro } from "@/hooks/usePedidosPresenciales";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type { ReciboDeCobro } from "@/types/pedidos-presenciales";
import { aDatosDeCobro, type BorradorDeCobro, COBRO_VACIO, CamposDeCobro } from "./CamposDeCobro";

interface Props {
  pedidoId: string;
  abierto: boolean;
  alCerrar: () => void;
  /** Avisa que el cobro quedó registrado (antes de que se cierre el diálogo). */
  alCobrar?: (recibo: ReciboDeCobro) => void;
}

/**
 * Registrar Cobro de Seña o Saldo Final Presencial. Qué se cobra (la seña o todo el saldo) y cuánto
 * lo decide el servidor; acá se elige el medio y, en efectivo, cuánto entregó el cliente.
 */
export function DialogoDeCobro({ pedidoId, abierto, alCerrar, alCobrar }: Props) {
  const estado = useEstadoDeCobro(pedidoId, abierto);
  const registrar = useRegistrarCobro(pedidoId);
  const [cobro, setCobro] = useState<BorradorDeCobro>(COBRO_VACIO);
  const [recibo, setRecibo] = useState<ReciboDeCobro | null>(null);

  function cerrar() {
    setCobro(COBRO_VACIO);
    setRecibo(null);
    registrar.reset();
    alCerrar();
  }

  const error = registrar.error ? comoErrorDeApi(registrar.error) : null;
  const errorDe = (campo: string) => error?.errores[campo]?.[0];

  let contenido;
  if (recibo) {
    contenido = <Recibo recibo={recibo} alCerrar={cerrar} />;
  } else if (estado.isPending) {
    contenido = <Cargando texto="Consultando el saldo…" />;
  } else if (estado.isError) {
    contenido = (
      <EstadoError mensajes={comoErrorDeApi(estado.error).mensajes} alReintentar={() => void estado.refetch()} />
    );
  } else if (!estado.data.cobro) {
    contenido = (
      <>
        <Alerta tono="info">{estado.data.motivoSinCobro}</Alerta>
        <div className="flex justify-end">
          <Boton variante="secundario" onClick={cerrar}>
            Cerrar
          </Boton>
        </div>
      </>
    );
  } else {
    const aCobrar = estado.data.cobro;
    const enviar = (e: FormEvent) => {
      e.preventDefault();
      registrar.mutate(
        { ...aDatosDeCobro(cobro), montoACobrar: aCobrar.monto },
        {
          onSuccess: (registrado) => {
            setRecibo(registrado);
            alCobrar?.(registrado);
          },
        },
      );
    };
    contenido = (
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt className="text-ink-soft">Total del pedido</dt>
          <dd className="text-right">{formatearPrecio(estado.data.montoTotal)}</dd>
          <dt className="text-ink-soft">Ya abonado</dt>
          <dd className="text-right">{formatearPrecio(estado.data.montoAbonado)}</dd>
          <dt className="font-semibold">{aCobrar.etiqueta} a cobrar</dt>
          <dd className="text-right text-lg font-semibold">{formatearPrecio(aCobrar.monto)}</dd>
        </dl>
        {aCobrar.tipo === "Sena" && (
          <Alerta tono="info">Avisale al cliente que la seña no se reintegra si después cancela el pedido.</Alerta>
        )}
        <CamposDeCobro
          valor={cobro}
          deshabilitado={registrar.isPending}
          errores={{
            medioPago: errorDe("medioPago"),
            montoRecibido: errorDe("montoRecibido"),
            comprobante: errorDe("comprobante"),
          }}
          alCambiar={(cambios) => {
            registrar.reset();
            setCobro({ ...cobro, ...cambios });
          }}
        />
        <Alerta tono="error" mensajes={error?.erroresGenerales ?? []} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar} disabled={registrar.isPending}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={registrar.isPending} disabled={cobro.medioPago === ""}>
            Registrar cobro de {formatearPrecio(aCobrar.monto)}
          </Boton>
        </div>
      </form>
    );
  }

  return (
    <Dialogo abierto={abierto} titulo="Registrar cobro" alCerrar={cerrar} bloqueado={registrar.isPending}>
      {contenido}
    </Dialogo>
  );
}

function Recibo({ recibo, alCerrar }: { recibo: ReciboDeCobro; alCerrar: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <Alerta tono="exito">
        Se registró el cobro de {recibo.tipoEtiqueta.toLowerCase()} del pedido N° {recibo.numeroPedido}. Estado:{" "}
        {recibo.estadoPedido}.
      </Alerta>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <dt className="text-ink-soft">Cobrado</dt>
        <dd className="text-right">
          {formatearPrecio(recibo.monto)} · {recibo.medioPago}
        </dd>
        {recibo.montoRecibido !== null && (
          <>
            <dt className="text-ink-soft">Dinero recibido</dt>
            <dd className="text-right">{formatearPrecio(recibo.montoRecibido)}</dd>
            <dt className="font-semibold">Vuelto</dt>
            <dd className="text-right text-lg font-semibold">{formatearPrecio(recibo.vuelto)}</dd>
          </>
        )}
        <dt className="text-ink-soft">Saldo pendiente</dt>
        <dd className="text-right">{formatearPrecio(recibo.saldoPendiente)}</dd>
      </dl>
      <div className="flex justify-end">
        <Boton onClick={alCerrar}>Listo</Boton>
      </div>
    </div>
  );
}
