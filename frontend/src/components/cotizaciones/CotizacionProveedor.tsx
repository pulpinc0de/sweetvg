"use client";

import { useParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { formatearCantidad, leerCantidad } from "@/components/insumos/cantidades";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoCasilla, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { Logo } from "@/components/ui/Logo";
import { useCotizacionProveedor, useResponderCotizacion } from "@/hooks/useCotizaciones";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { CotizacionParaProveedor, RespuestaDeInsumo } from "@/types/cotizaciones";

export function CotizacionProveedorPorRuta() {
  const { token } = useParams<{ token: string }>();
  return <CotizacionProveedor token={token} />;
}

/**
 * La página del enlace que recibe el proveedor: carga el precio y la cantidad que puede entregar de
 * cada insumo, o marca que no lo tiene. Puede corregir mientras siga abierta. No necesita usuario.
 */
export function CotizacionProveedor({ token }: { token: string }) {
  const consulta = useCotizacionProveedor(token);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <Logo destino="/" />
      {consulta.isPending ? (
        <Cargando texto="Cargando la solicitud de cotización…" />
      ) : consulta.isError ? (
        <EstadoError
          mensajes={comoErrorDeApi(consulta.error).mensajes}
          alReintentar={comoErrorDeApi(consulta.error).status === 404 ? undefined : () => void consulta.refetch()}
        />
      ) : (
        <Formulario token={token} cotizacion={consulta.data} />
      )}
    </div>
  );
}

interface Fila {
  noLoTengo: boolean;
  precio: string;
  cantidad: string;
}

const aTexto = (valor: number | null) => (valor === null ? "" : String(valor).replace(".", ","));

function Formulario({ token, cotizacion }: { token: string; cotizacion: CotizacionParaProveedor }) {
  const responder = useResponderCotizacion(token);
  const [filas, setFilas] = useState<Record<string, Fila>>(() =>
    Object.fromEntries(
      cotizacion.items.map((item) => [
        item.detalleId,
        {
          noLoTengo: item.noLoTengo,
          precio: aTexto(item.precioUnitario),
          cantidad: aTexto(item.cantidadOfrecida),
        },
      ]),
    ),
  );
  const [guardada, setGuardada] = useState(false);
  const error = responder.error ? comoErrorDeApi(responder.error) : null;
  const errorDe = (indice: number, campo: string) => error?.errores[`items.${indice}.${campo}`]?.[0];

  function cambiar(id: string, cambios: Partial<Fila>) {
    setGuardada(false);
    responder.reset();
    setFilas((actuales) => ({ ...actuales, [id]: { ...actuales[id], ...cambios } }));
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    const items: RespuestaDeInsumo[] = cotizacion.items.map(({ detalleId }) => {
      const fila = filas[detalleId];
      if (fila.noLoTengo) return { detalleId, noLoTengo: true };
      return {
        detalleId,
        precioUnitario: leerCantidad(fila.precio),
        cantidadOfrecida: leerCantidad(fila.cantidad),
      };
    });
    responder.mutate(items, { onSuccess: () => setGuardada(true) });
  }

  return (
    <section aria-labelledby="titulo-cotizacion" className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="titulo-cotizacion" className="font-serif text-3xl">
          Solicitud de cotización N° {cotizacion.numeroSdc}
        </h1>
        <p className="text-ink-soft">
          Para {cotizacion.proveedor}. Indicá el precio por unidad y cuánto podés entregar de cada insumo, o marcá que
          no lo tenés.{" "}
          {cotizacion.abierta && <>Podés corregirlo hasta el {formatearMomento(cotizacion.fechaVencimiento)} hs.</>}
        </p>
        {cotizacion.fechaRespuesta && (
          <Alerta tono="info">
            Ya recibimos tu cotización el {formatearMomento(cotizacion.fechaRespuesta)} hs.
            {cotizacion.abierta ? " Si cambiás algo, volvé a guardarla." : ""}
          </Alerta>
        )}
        {cotizacion.motivoCerrada && <Alerta tono="info">{cotizacion.motivoCerrada}</Alerta>}
      </header>

      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        <ul className="flex flex-col gap-4">
          {cotizacion.items.map((item, indice) => {
            const fila = filas[item.detalleId];
            const deshabilitado = !cotizacion.abierta || responder.isPending;
            return (
              <li key={item.detalleId} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">{item.insumo}</span>
                  <span className="text-sm text-ink-soft">
                    Necesitamos {formatearCantidad(item.cantidadSolicitada, item.unidad)}
                  </span>
                </div>
                <CampoCasilla
                  etiqueta="No lo tengo"
                  checked={fila.noLoTengo}
                  disabled={deshabilitado}
                  onChange={(e) => cambiar(item.detalleId, { noLoTengo: e.target.checked })}
                />
                {!fila.noLoTengo && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <CampoTexto
                      etiqueta={`Precio por ${item.unidad} de ${item.insumo}`}
                      inputMode="decimal"
                      autoComplete="off"
                      value={fila.precio}
                      disabled={deshabilitado}
                      error={errorDe(indice, "precioUnitario")}
                      onChange={(e) => cambiar(item.detalleId, { precio: e.target.value })}
                    />
                    <CampoTexto
                      etiqueta={`Cuánto podés entregar de ${item.insumo} (${item.unidad})`}
                      inputMode="decimal"
                      autoComplete="off"
                      value={fila.cantidad}
                      disabled={deshabilitado}
                      error={errorDe(indice, "cantidadOfrecida")}
                      onChange={(e) => cambiar(item.detalleId, { cantidad: e.target.value })}
                    />
                  </div>
                )}
                {!cotizacion.abierta && item.precioUnitario !== null && (
                  <p className="text-sm text-ink-soft">
                    Cotizaste {formatearPrecio(item.precioUnitario)} por {item.unidad}.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <Alerta tono="error" mensajes={error?.erroresGenerales ?? []} />
        {error && Object.keys(error.errores).length > 0 && <Alerta tono="error">Revisá los datos marcados.</Alerta>}
        {guardada && <Alerta tono="info">¡Gracias! Guardamos tu cotización.</Alerta>}
        {cotizacion.abierta && (
          <div>
            <Boton type="submit" cargando={responder.isPending}>
              {cotizacion.fechaRespuesta ? "Guardar los cambios" : "Enviar la cotización"}
            </Boton>
          </div>
        )}
      </form>
    </section>
  );
}
