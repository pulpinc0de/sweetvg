"use client";

import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import {
  type CambiosCotizacionAutomatica,
  useCambiarCotizacionAutomatica,
  useCotizacionAutomatica,
} from "@/hooks/useParametros";
import { comoErrorDeApi } from "@/lib/errores";

/** Lo que se confirma antes de cambiar: qué se cambia y qué se le explica a la Administradora. */
interface PorConfirmar {
  cambios: CambiosCotizacionAutomatica;
  titulo: string;
  explicacion: string;
  boton: string;
}

const DESACTIVAR_COTIZACION: PorConfirmar = {
  cambios: { activa: false },
  titulo: "¿Desactivar la cotización automática?",
  explicacion:
    "Mientras esté desactivada, el sistema no les va a pedir cotización a los proveedores cuando un insumo baje de su mínimo. Vas a tener que pedirla por tu cuenta. Podés volver a activarla cuando quieras.",
  boton: "Desactivar",
};

const ACTIVAR_ENCARGO: PorConfirmar = {
  cambios: { encargoAutomatico: true },
  titulo: "¿Activar el encargo automático?",
  explicacion:
    "Cuando se cierre una cotización, el sistema les va a encargar por correo, sin preguntarte, a los proveedores que ganaron: lo que pidió cada uno, a su precio. Podés desactivarlo cuando quieras.",
  boton: "Activar",
};

/**
 * Los interruptores de la cotización a proveedores (MI-02): si se pide cotización sola cuando un
 * insumo baja de su mínimo, y si al cerrar la comparación se les encarga solo a los que ganaron.
 */
export function CotizacionAutomatica() {
  const consulta = useCotizacionAutomatica();
  const cambiar = useCambiarCotizacionAutomatica();
  const [porConfirmar, setPorConfirmar] = useState<PorConfirmar | null>(null);
  const [errores, setErrores] = useState<string[]>([]);

  const aplicar = (cambios: CambiosCotizacionAutomatica) => {
    setErrores([]);
    cambiar.mutate(cambios, {
      onSuccess: () => setPorConfirmar(null),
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
    const { activa, encargoAutomatico } = consulta.data;
    contenido = (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border p-4">
          <Insignia tono={activa ? "ok" : "apagado"}>{activa ? "Activa" : "Desactivada"}</Insignia>
          <p className="min-w-0 flex-1 text-sm text-ink-soft">
            {activa
              ? "Cuando un insumo baja de su mínimo, se le pide cotización a cada uno de sus proveedores activos."
              : "El stock bajo se sigue avisando, pero no se le pide cotización a ningún proveedor."}
          </p>
          {activa ? (
            <Boton
              variante="secundario"
              onClick={() => setPorConfirmar(DESACTIVAR_COTIZACION)}
              disabled={cambiar.isPending}
            >
              Desactivar
            </Boton>
          ) : (
            <Boton onClick={() => aplicar({ activa: true })} cargando={cambiar.isPending}>
              Activar
            </Boton>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border p-4">
          <span className="font-semibold">Encargo automático</span>
          <Insignia tono={encargoAutomatico ? "ok" : "apagado"}>
            {encargoAutomatico ? "Activo" : "Desactivado"}
          </Insignia>
          <p className="min-w-0 flex-1 text-sm text-ink-soft">
            {encargoAutomatico
              ? "Al cerrarse una cotización, se les encarga solo a los proveedores que ganaron."
              : "Al cerrarse una cotización te llega la comparación y encargás vos desde Cotizaciones."}
          </p>
          {encargoAutomatico ? (
            <Boton
              variante="secundario"
              onClick={() => aplicar({ encargoAutomatico: false })}
              cargando={cambiar.isPending}
            >
              Desactivar
            </Boton>
          ) : (
            <Boton onClick={() => setPorConfirmar(ACTIVAR_ENCARGO)} disabled={cambiar.isPending}>
              Activar
            </Boton>
          )}
        </div>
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
          Pide precio por correo, con un PDF y un enlace para que cada proveedor cargue precio y cantidad,
          por lo que falta para llegar al stock máximo de cada insumo.
        </p>
      </header>
      {!porConfirmar && <Alerta tono="error" mensajes={errores} />}
      {contenido}
      <Dialogo
        abierto={porConfirmar !== null}
        titulo={porConfirmar?.titulo ?? ""}
        alCerrar={() => setPorConfirmar(null)}
        bloqueado={cambiar.isPending}
      >
        <p>{porConfirmar?.explicacion}</p>
        <Alerta tono="error" mensajes={errores} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={() => setPorConfirmar(null)} disabled={cambiar.isPending}>
            Cancelar
          </Boton>
          <Boton
            onClick={() => porConfirmar && aplicar(porConfirmar.cambios)}
            cargando={cambiar.isPending}
          >
            {porConfirmar?.boton}
          </Boton>
        </div>
      </Dialogo>
    </section>
  );
}
