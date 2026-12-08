"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { formatearCantidad } from "@/components/insumos/cantidades";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { Estrellas, SelectorDeEstrellas } from "@/components/ui/Estrellas";
import { Insignia } from "@/components/ui/Insignia";
import {
  useCalificarEncargo,
  useCerrarRonda,
  useEncargarRonda,
  useReenviarEnlace,
  useRonda,
} from "@/hooks/useCotizaciones";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { RondaDetalle, SolicitudDeLaRonda } from "@/types/cotizaciones";
import { TONO_RONDA } from "./ListadoRondas";

const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-4xl px-5 py-2 text-sm font-semibold border border-input bg-card text-ink hover:bg-secondary";

export function DetalleRondaPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <DetalleRonda id={id} />;
}

/** Una cotización: la comparación por insumo, a quién se le encarga cada parte, y cada proveedor. */
export function DetalleRonda({ id }: { id: string }) {
  const consulta = useRonda(id);

  if (consulta.isPending) return <Cargando texto="Cargando la cotización…" />;
  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <EstadoError
        mensajes={error.mensajes}
        alReintentar={error.status === 404 ? undefined : () => void consulta.refetch()}
      />
    );
  }
  return <Contenido ronda={consulta.data} />;
}

function Contenido({ ronda }: { ronda: RondaDetalle }) {
  return (
    <section aria-labelledby="titulo-ronda" className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="titulo-ronda" className="font-serif text-3xl">
            Cotización N° {ronda.numero}
          </h1>
          <Insignia tono={TONO_RONDA[ronda.estado]}>{ronda.estadoEtiqueta}</Insignia>
        </div>
        <p className="text-ink-soft">
          Pedida el {formatearMomento(ronda.fechaCreacion)} hs
          {ronda.fechaCierre && <> · Cerrada el {formatearMomento(ronda.fechaCierre)} hs</>} · Respondieron{" "}
          {ronda.respondieron} de {ronda.proveedores}
        </p>
        <Alerta tono="info" mensajes={ronda.avisos} />
      </header>

      <Acciones ronda={ronda} />

      {ronda.insumos.map((insumo) => (
        <section key={insumo.insumoId} aria-label={insumo.nombre} className="flex flex-col gap-2">
          <h2 className="font-serif text-2xl">
            {insumo.nombre}{" "}
            <span className="text-base text-ink-soft">
              · se piden {formatearCantidad(insumo.cantidadSolicitada, insumo.unidad)}
            </span>
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Lo que cotizó cada proveedor para {insumo.nombre}</caption>
              <thead className="bg-muted text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Proveedor</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Precio unitario</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Puede entregar</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Calificación</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Se le encarga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {insumo.ofertas.map((oferta) => (
                  <tr key={oferta.solicitudId} className={oferta.cantidadEncargada ? "bg-ok-bg" : undefined}>
                    <td className="px-4 py-3 font-semibold">{oferta.proveedor}</td>
                    <td className="px-4 py-3 text-right">
                      {!oferta.respondio
                        ? "Sin respuesta"
                        : oferta.precioUnitario === null
                          ? "No lo tiene"
                          : formatearPrecio(oferta.precioUnitario)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {oferta.precioUnitario === null ? "—" : formatearCantidad(oferta.cantidadOfrecida, insumo.unidad)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {oferta.calificacion === null ? "Sin calificar" : <Estrellas valor={oferta.calificacion} />}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {oferta.cantidadEncargada ? formatearCantidad(oferta.cantidadEncargada, insumo.unidad) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {insumo.faltante !== null && insumo.faltante > 0 && (
            <Alerta tono="error">
              {insumo.faltante === insumo.cantidadSolicitada
                ? "Nadie lo cotizó: hay que comprarlo por otro lado."
                : `Entre todos no alcanzan: faltan ${formatearCantidad(insumo.faltante, insumo.unidad)}.`}
            </Alerta>
          )}
        </section>
      ))}

      <section aria-labelledby="titulo-proveedores" className="flex flex-col gap-3">
        <h2 id="titulo-proveedores" className="font-serif text-2xl">
          Proveedores
        </h2>
        <ul className="flex flex-col gap-3">
          {ronda.solicitudes.map((solicitud) => (
            <Solicitud key={solicitud.id} rondaId={ronda.id} solicitud={solicitud} />
          ))}
        </ul>
      </section>

      <div>
        <Link href="/panel/cotizaciones" className={ENLACE}>
          Volver a las cotizaciones
        </Link>
      </div>
    </section>
  );
}

/** Cerrar antes del plazo y encargar, cada una con su confirmación. */
function Acciones({ ronda }: { ronda: RondaDetalle }) {
  const cerrar = useCerrarRonda(ronda.id);
  const encargar = useEncargarRonda(ronda.id);
  const [confirmando, setConfirmando] = useState<"cerrar" | "encargar" | null>(null);
  const accion = confirmando === "cerrar" ? cerrar : encargar;
  const error = accion.error ? comoErrorDeApi(accion.error) : null;
  const ganadores = ronda.solicitudes.filter((s) => s.totalEncargado !== null);

  if (!ronda.acciones.cerrar && !ronda.acciones.encargar) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-muted p-4">
      <p className="min-w-0 flex-1 text-sm text-ink-soft">
        {ronda.acciones.cerrar
          ? "Se cierra sola cuando respondan todos o venza el plazo. Si ya tenés lo que necesitás, podés cerrarla ahora."
          : "Ya está la comparación. Al encargar, a cada proveedor le llega por correo lo que se le encarga, a su precio."}
      </p>
      {ronda.acciones.cerrar && (
        <Boton variante="secundario" onClick={() => setConfirmando("cerrar")}>
          Cerrar ahora
        </Boton>
      )}
      {ronda.acciones.encargar && <Boton onClick={() => setConfirmando("encargar")}>Encargar</Boton>}

      <Dialogo
        abierto={confirmando !== null}
        titulo={confirmando === "cerrar" ? "¿Cerrar la cotización?" : "¿Encargar a los proveedores que ganaron?"}
        alCerrar={() => setConfirmando(null)}
        bloqueado={accion.isPending}
      >
        {confirmando === "cerrar" ? (
          <p>
            Los proveedores que no respondieron ya no van a poder cargar precios. Se reparte cada insumo con lo que
            se cotizó hasta ahora.
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {ganadores.map((s) => (
              <li key={s.id}>
                <strong>{s.proveedor}</strong>: {formatearPrecio(s.totalEncargado!)}
              </li>
            ))}
          </ul>
        )}
        <Alerta tono="error" mensajes={error?.mensajes ?? []} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={() => setConfirmando(null)} disabled={accion.isPending}>
            Volver
          </Boton>
          <Boton
            cargando={accion.isPending}
            onClick={() => accion.mutate(undefined, { onSuccess: () => setConfirmando(null) })}
          >
            {confirmando === "cerrar" ? "Sí, cerrar" : "Sí, encargar"}
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}

/** Un proveedor de la ronda: cómo va su solicitud, lo que se le encargó, y enlace nuevo o calificación. */
function Solicitud({ rondaId, solicitud }: { rondaId: string; solicitud: SolicitudDeLaRonda }) {
  const reenviar = useReenviarEnlace(rondaId);
  const calificar = useCalificarEncargo(rondaId);
  const [dialogo, setDialogo] = useState<"reenviar" | "calificar" | null>(null);
  // Sin calificación previa no se elige nada de antemano: el Administrador marca cada criterio.
  const [estrellas, setEstrellas] = useState<Record<"despacho" | "precio" | "calidad", number | null>>({
    despacho: solicitud.calificacion?.despacho ?? null,
    precio: solicitud.calificacion?.precio ?? null,
    calidad: solicitud.calificacion?.calidad ?? null,
  });
  const accion = dialogo === "reenviar" ? reenviar : calificar;
  const error = accion.error ? comoErrorDeApi(accion.error) : null;

  function guardarCalificacion(e: FormEvent) {
    e.preventDefault();
    calificar.mutate({ solicitudId: solicitud.id, ...estrellas }, { onSuccess: () => setDialogo(null) });
  }

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">
          {solicitud.proveedor} · Solicitud N° {solicitud.numeroSdc}
        </span>
        <Insignia tono={solicitud.estado === "Respondida" ? "ok" : solicitud.estado === "Vencida" ? "apagado" : "aviso"}>
          {solicitud.estadoEtiqueta}
        </Insignia>
      </div>
      <p className="text-sm text-ink-soft">
        {solicitud.emailDestino}
        {solicitud.fechaRespuesta && <> · Respondió el {formatearMomento(solicitud.fechaRespuesta)} hs</>}
        {!solicitud.fechaRespuesta && solicitud.fechaVencimiento && (
          <> · Puede responder hasta el {formatearMomento(solicitud.fechaVencimiento)} hs</>
        )}
        {solicitud.fechaEncargo && (
          <>
            {" "}
            · Se le encargó el {formatearMomento(solicitud.fechaEncargo)} hs por{" "}
            {formatearPrecio(solicitud.totalEncargado ?? 0)}
          </>
        )}
      </p>
      {solicitud.calificacion && (
        <dl aria-label="Calificación de este encargo" className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {(
            [
              ["Despacho", solicitud.calificacion.despacho],
              ["Precio", solicitud.calificacion.precio],
              ["Calidad", solicitud.calificacion.calidad],
            ] as const
          ).map(([criterio, valor]) => (
            <div key={criterio} className="flex items-center gap-2">
              <dt className="text-ink-soft">{criterio}</dt>
              <dd>
                <Estrellas valor={valor} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {(solicitud.puedeReenviarEnlace || solicitud.puedeCalificar) && (
        <div className="flex flex-wrap gap-3">
          {solicitud.puedeReenviarEnlace && (
            <Boton variante="secundario" onClick={() => setDialogo("reenviar")}>
              Reenviar el enlace
            </Boton>
          )}
          {solicitud.puedeCalificar && (
            <Boton variante="secundario" onClick={() => setDialogo("calificar")}>
              {solicitud.calificacion ? "Cambiar la calificación" : "Calificar el encargo"}
            </Boton>
          )}
        </div>
      )}

      <Dialogo
        abierto={dialogo !== null}
        titulo={dialogo === "reenviar" ? `¿Reenviar el enlace a ${solicitud.proveedor}?` : `Calificar a ${solicitud.proveedor}`}
        alCerrar={() => setDialogo(null)}
        bloqueado={accion.isPending}
      >
        {dialogo === "reenviar" ? (
          <>
            <p>
              Le llega un correo con un enlace nuevo y un plazo nuevo para cargar sus precios. El enlace anterior deja
              de servir.
            </p>
            <Alerta tono="error" mensajes={error?.mensajes ?? []} />
            <div className="flex flex-wrap justify-end gap-3">
              <Boton variante="secundario" onClick={() => setDialogo(null)} disabled={reenviar.isPending}>
                Volver
              </Boton>
              <Boton
                cargando={reenviar.isPending}
                onClick={() => reenviar.mutate(solicitud.id, { onSuccess: () => setDialogo(null) })}
              >
                Sí, reenviar
              </Boton>
            </div>
          </>
        ) : (
          <form onSubmit={guardarCalificacion} className="flex flex-col gap-4">
            <p className="text-sm text-ink-soft">
              Cuenta para el promedio del proveedor, que desempata cuando dos cotizan el mismo precio.
            </p>
            {(
              [
                ["despacho", "Velocidad de despacho"],
                ["precio", "Precio"],
                ["calidad", "Calidad"],
              ] as const
            ).map(([criterio, etiqueta]) => (
              <SelectorDeEstrellas
                key={criterio}
                etiqueta={etiqueta}
                valor={estrellas[criterio]}
                error={error?.errores[criterio]?.[0]}
                deshabilitado={calificar.isPending}
                alCambiar={(valor) => setEstrellas({ ...estrellas, [criterio]: valor })}
              />
            ))}
            <Alerta tono="error" mensajes={error?.erroresGenerales ?? []} />
            <div className="flex flex-wrap justify-end gap-3">
              <Boton variante="secundario" onClick={() => setDialogo(null)} disabled={calificar.isPending}>
                Volver
              </Boton>
              <Boton type="submit" cargando={calificar.isPending}>
                Guardar calificación
              </Boton>
            </div>
          </form>
        )}
      </Dialogo>
    </li>
  );
}
