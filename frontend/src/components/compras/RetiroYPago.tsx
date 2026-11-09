"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { CLAVE_CARRITO } from "@/hooks/useCarrito";
import { useHorariosDeRetiro, useIniciarCompra } from "@/hooks/useCompras";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearDiaConSemana } from "@/lib/formatos";

interface Props {
  /** Si algún producto del carrito no se puede comprar, se espera a que el cliente lo ajuste. */
  hayAvisos: boolean;
  /** A dónde ir para pagar. Por defecto, la dirección del checkout de la billetera virtual. */
  alRedirigir?: (url: string) => void;
}

const irA = (url: string) => window.location.assign(url);

/** Elegir cuándo se retira la compra y pasar al pago. El servidor valida el día, la hora y el carrito. */
export function RetiroYPago({ hayAvisos, alRedirigir = irA }: Props) {
  const horarios = useHorariosDeRetiro();
  const iniciar = useIniciarCompra();
  const clienteDeConsultas = useQueryClient();
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");

  if (horarios.isPending) return <Cargando texto="Cargando los horarios de retiro…" />;

  if (horarios.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(horarios.error).mensajes}
        alReintentar={() => void horarios.refetch()}
      />
    );
  }

  const dias = horarios.data.dias;
  if (dias.length === 0) {
    return (
      <EstadoVacio
        titulo="Por ahora no hay horarios de retiro"
        texto="No tenemos días disponibles para retirar en este momento. Probá de nuevo más tarde."
      />
    );
  }

  const horasDelDia = dias.find((dia) => dia.fecha === fecha)?.horas ?? [];
  const error = iniciar.error ? comoErrorDeApi(iniciar.error) : null;
  const yendoAPagar = iniciar.isPending || iniciar.isSuccess;

  function pagar() {
    iniciar.mutate(
      { fecha, hora },
      {
        onSuccess: (compra) => alRedirigir(compra.urlPago),
        // Si el carrito cambió (precio o stock), el servidor ya lo ajustó: se muestra como quedó.
        onError: () => void clienteDeConsultas.invalidateQueries({ queryKey: CLAVE_CARRITO }),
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

      <div className="grid gap-4 sm:grid-cols-2">
        <CampoSeleccion
          etiqueta="Día de retiro"
          value={fecha}
          disabled={yendoAPagar}
          error={error?.errores.fecha?.[0]}
          onChange={(evento) => {
            iniciar.reset();
            setFecha(evento.target.value);
            setHora("");
          }}
        >
          <option value="">Elegí un día</option>
          {dias.map((dia) => (
            <option key={dia.fecha} value={dia.fecha}>
              {formatearDiaConSemana(dia.fecha)}
            </option>
          ))}
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta="Hora de retiro"
          value={hora}
          disabled={fecha === "" || yendoAPagar}
          error={error?.errores.hora?.[0]}
          onChange={(evento) => {
            iniciar.reset();
            setHora(evento.target.value);
          }}
        >
          <option value="">{fecha === "" ? "Primero elegí un día" : "Elegí una hora"}</option>
          {horasDelDia.map((opcion) => (
            <option key={opcion} value={opcion}>
              {opcion} hs
            </option>
          ))}
        </CampoSeleccion>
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
          onClick={pagar}
        >
          {iniciar.isSuccess ? "Yendo a MercadoPago…" : "Proceder al pago"}
        </Boton>
      </div>
    </section>
  );
}
