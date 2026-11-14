"use client";

import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useCambiarCotizacionAutomatica, useCotizacionAutomatica } from "@/hooks/useParametros";
import { comoErrorDeApi } from "@/lib/errores";

/**
 * Interruptor de la cotización automática (MI-02): si está activa, cuando un insumo baja de su
 * mínimo el sistema le pide cotización al proveedor principal por correo.
 */
export function CotizacionAutomatica() {
  const consulta = useCotizacionAutomatica();
  const cambiar = useCambiarCotizacionAutomatica();
  const [confirmando, setConfirmando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);

  const aplicar = (activa: boolean) => {
    setErrores([]);
    cambiar.mutate(activa, {
      onSuccess: () => setConfirmando(false),
      onError: (error) => setErrores(comoErrorDeApi(error).mensajes),
    });
  };

  let contenido;
  if (consulta.isPending) {
    contenido = <Cargando texto="Cargando la cotización automática…" />;
  } else if (consulta.isError) {
    contenido = (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  } else {
    const { activa } = consulta.data;
    contenido = (
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line p-4">
        <Insignia tono={activa ? "ok" : "apagado"}>{activa ? "Activa" : "Desactivada"}</Insignia>
        <p className="min-w-0 flex-1 text-sm text-ink-soft">
          {activa
            ? "Cuando un insumo baja de su mínimo, se le envía la solicitud al proveedor principal."
            : "El stock bajo se sigue avisando, pero no se le pide cotización a ningún proveedor."}
        </p>
        {activa ? (
          <Boton variante="secundario" onClick={() => setConfirmando(true)} disabled={cambiar.isPending}>
            Desactivar
          </Boton>
        ) : (
          <Boton onClick={() => aplicar(true)} cargando={cambiar.isPending}>
            Activar
          </Boton>
        )}
      </div>
    );
  }

  return (
    <section aria-labelledby="titulo-cotizacion" className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 id="titulo-cotizacion" className="font-serif text-2xl">
          Cotización automática a proveedores
        </h2>
        <p className="text-ink-soft">
          Pide precio por correo, con un PDF, por lo que falta para llegar al stock máximo de cada insumo.
        </p>
      </header>
      {!confirmando && <Alerta tono="error" mensajes={errores} />}
      {contenido}
      <Dialogo
        abierto={confirmando}
        titulo="¿Desactivar la cotización automática?"
        alCerrar={() => setConfirmando(false)}
        bloqueado={cambiar.isPending}
      >
        <p>
          Mientras esté desactivada, el sistema no les va a pedir cotización a los proveedores cuando un
          insumo baje de su mínimo. Vas a tener que pedirla por tu cuenta. Podés volver a activarla cuando
          quieras.
        </p>
        <Alerta tono="error" mensajes={errores} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={() => setConfirmando(false)} disabled={cambiar.isPending}>
            Cancelar
          </Boton>
          <Boton onClick={() => aplicar(false)} cargando={cambiar.isPending}>
            Desactivar
          </Boton>
        </div>
      </Dialogo>
    </section>
  );
}
