"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoCasilla } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useAlVolverALaPagina } from "@/hooks/useAlVolverALaPagina";
import { CLAVE_CARRITO } from "@/hooks/useCarrito";
import { useCuponDeLaCompra, useHorariosDeRetiro, useIniciarCompra } from "@/hooks/useCompras";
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
  const [usarCupon, setUsarCupon] = useState(true);
  const cupon = useCuponDeLaCompra(
    carrito.items.map((item) => `${item.id}:${item.cantidad}:${item.subtotal}`).join("|"),
  );

  // Si vuelve de MercadoPago con "atrás" sin pagar, la pantalla queda como antes de confirmar
  // (con el día y la hora elegidos) y se vuelven a pedir el carrito y el cupón al servidor.
  useAlVolverALaPagina(() => {
    iniciar.reset();
    setConfirmando(false);
    void clienteDeConsultas.invalidateQueries({ queryKey: CLAVE_CARRITO });
    void cupon.refetch();
  });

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
  // El cupón se ofrece solo si el servidor dice que descuenta algo en este carrito.
  const datosCupon = cupon.data?.cupon ? cupon.data : null;
  const conCupon = usarCupon && datosCupon !== null && datosCupon.montoDescuento > 0;

  function pagar() {
    iniciar.mutate(
      { fecha, hora, usarCupon: conCupon },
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
      className="@container flex flex-col gap-4 rounded-2xl border border-border bg-muted p-5"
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

      <div className="grid gap-4 @lg:grid-cols-2 @lg:items-start">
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

      {datosCupon && datosCupon.cupon && (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
          <p className="font-semibold">Tenés un cupón: {datosCupon.cupon.codigo}</p>
          <p className="text-sm text-ink-soft">{datosCupon.cupon.descripcion}. Se usa en una sola compra.</p>
          {datosCupon.montoDescuento > 0 ? (
            <>
              <CampoCasilla
                etiqueta={`Usar mi cupón en esta compra (−${formatearPrecio(datosCupon.montoDescuento)})`}
                checked={usarCupon}
                disabled={yendoAPagar}
                onChange={(e) => {
                  iniciar.reset();
                  setUsarCupon(e.target.checked);
                }}
              />
              {conCupon && (
                <p className="text-sm">
                  Total con el cupón: <strong>{formatearPrecio(datosCupon.totalConCupon)}</strong>
                </p>
              )}
            </>
          ) : (
            datosCupon.aviso && <p className="text-sm">{datosCupon.aviso}</p>
          )}
          {error?.errores.usarCupon && (
            <p role="alert" className="text-sm font-medium text-error">
              {error.errores.usarCupon[0]}
            </p>
          )}
        </div>
      )}

      <Alerta tono="error" mensajes={error?.erroresGenerales ?? []} />
      {hayAvisos && (
        <p className="text-sm font-medium text-error">
          Para continuar, ajustá o sacá los productos marcados en tu carrito.
        </p>
      )}

      <div className="flex flex-col gap-2 @lg:flex-row @lg:items-center @lg:justify-between">
        <p className="text-sm text-ink-soft">
          El pago se hace en MercadoPago. Cuando se confirme, vas a ver tu comprobante.
        </p>
        <Boton
          className="brillo"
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
        {conCupon && datosCupon && (
          <p className="flex justify-between border-t border-border pt-3">
            <span>Cupón {datosCupon.cupon?.codigo}</span>
            <span className="whitespace-nowrap">− {formatearPrecio(datosCupon.montoDescuento)}</span>
          </p>
        )}
        <p className="flex justify-between border-t border-border pt-3 text-xl font-semibold">
          <span>Total a pagar</span>
          <span>{formatearPrecio(conCupon && datosCupon ? datosCupon.totalConCupon : carrito.total)}</span>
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
