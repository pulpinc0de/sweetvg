"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { CLAVE_CARRITO } from "@/hooks/useCarrito";
import { useHorariosDeRetiro, useIniciarCompra } from "@/hooks/useCompras";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFechaLarga, formatearPrecio } from "@/lib/formatos";
import type { Carrito } from "@/types/carrito";
import { CalendarioDeRetiro } from "./CalendarioDeRetiro";
import { SelectorDeHora } from "./SelectorDeHora";

interface Props {
  /** El carrito como lo devolvió el servidor, para el resumen de la confirmación. */
  carrito: Carrito;
  /** Si algún producto del carrito no se puede comprar, se espera a que el cliente lo ajuste. */
  hayAvisos: boolean;
  /** A dónde ir para pagar. Por defecto, la dirección del checkout de la billetera virtual. */
  alRedirigir?: (url: string) => void;
}

const irA = (url: string) => window.location.assign(url);

/** Elegir cuándo se retira la compra y pasar al pago. El servidor valida el día, la hora y el carrito. */
export function RetiroYPago({ carrito, hayAvisos, alRedirigir = irA }: Props) {
  const horarios = useHorariosDeRetiro();
  const iniciar = useIniciarCompra();
  const clienteDeConsultas = useQueryClient();
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [confirmando, setConfirmando] = useState(false);

  if (horarios.isPending) return <Cargando texto="Cargando los horarios de retiro…" />;

  if (horarios.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(horarios.error).mensajes}
        alReintentar={() => void horarios.refetch()}
      />
    );
  }

  const { dias, hoy } = horarios.data;
  if (!dias.some((dia) => dia.horas.length > 0)) {
    return (
      <EstadoVacio
        titulo="Por ahora no hay horarios de retiro"
        texto="No tenemos días disponibles para retirar en este momento. Probá de nuevo más tarde."
      />
    );
  }

  const diaElegido = dias.find((dia) => dia.fecha === fecha);
  const error = iniciar.error ? comoErrorDeApi(iniciar.error) : null;
  const yendoAPagar = iniciar.isPending || iniciar.isSuccess;

  function pagar() {
    iniciar.mutate(
      { fecha, hora },
      {
        onSuccess: (compra) => alRedirigir(compra.urlPago),
        // Si el carrito cambió (precio o stock), el servidor ya lo ajustó: se cierra la
        // confirmación para que el cliente vea el error y el carrito como quedó.
        onError: () => {
          setConfirmando(false);
          void clienteDeConsultas.invalidateQueries({
            queryKey: CLAVE_CARRITO,
          });
        },
      },
    );
  }

  return (
    <section
      aria-labelledby="titulo-retiro"
      className="flex flex-col gap-4 rounded-xl border border-line bg-paper p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 id="titulo-retiro" className="font-serif text-2xl">
          ¿Cuándo retirás tu compra?
        </h2>
        <p className="text-ink-soft">
          Todo se retira en el local: no hacemos envíos. Elegí el día y la hora dentro de nuestro
          horario de atención.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
        <CalendarioDeRetiro
          etiqueta="Día de retiro"
          dias={dias}
          hoy={hoy}
          valor={fecha}
          deshabilitado={yendoAPagar}
          error={error?.errores.fecha?.[0]}
          alElegir={(elegida) => {
            iniciar.reset();
            setFecha(elegida);
            setHora("");
          }}
        />
        <SelectorDeHora
          etiqueta="Hora de retiro"
          horas={diaElegido?.horas ?? []}
          horasPasadas={diaElegido?.horasPasadas ?? []}
          valor={hora}
          sinDia={fecha === ""}
          deshabilitado={yendoAPagar}
          error={error?.errores.hora?.[0]}
          alElegir={(elegida) => {
            iniciar.reset();
            setHora(elegida);
          }}
        />
      </div>

      <Alerta tono="error" mensajes={error?.erroresGenerales ?? []} />
      {hayAvisos && (
        <p className="text-sm font-medium text-error">
          Para continuar, ajustá o sacá los productos marcados en tu carrito.
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-soft">
          El pago se hace en MercadoPago. Cuando se confirme, vas a ver tu comprobante.
        </p>
        <Boton
          cargando={yendoAPagar}
          disabled={fecha === "" || hora === "" || hayAvisos}
          onClick={() => {
            iniciar.reset();
            setConfirmando(true);
          }}
        >
          Proceder al pago
        </Boton>
      </div>

      <Dialogo
        abierto={confirmando}
        titulo="¿Confirmar compra?"
        alCerrar={() => setConfirmando(false)}
        bloqueado={yendoAPagar}
      >
        <ul className="flex flex-col gap-1">
          {carrito.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4">
              <span>
                {item.cantidad} × {item.nombre} <span className="text-ink-soft">({item.presentacion})</span>
              </span>
              <span className="whitespace-nowrap">{formatearPrecio(item.subtotal)}</span>
            </li>
          ))}
        </ul>
        <p className="flex justify-between border-t border-line pt-3 text-xl font-semibold">
          <span>Total a pagar</span>
          <span>{formatearPrecio(carrito.total)}</span>
        </p>
        <p>
          Retirás en el local el <strong>{formatearFechaLarga(fecha)}</strong> a las <strong>{hora} hs</strong>. No
          hacemos envíos.
        </p>
        <p className="text-sm text-ink-soft">El pago se hace en MercadoPago, por el total de la compra.</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={() => setConfirmando(false)} disabled={yendoAPagar}>
            Volver
          </Boton>
          <Boton cargando={yendoAPagar} onClick={pagar}>
            {iniciar.isSuccess ? "Yendo a MercadoPago…" : "Confirmar e ir a pagar"}
          </Boton>
        </div>
      </Dialogo>
    </section>
  );
}
