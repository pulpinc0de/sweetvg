"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Alerta } from "@/components/ui/Alerta";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useSolicitud } from "@/hooks/useSolicitudes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { Solicitud } from "@/types/solicitudes";

const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 font-semibold bg-terracotta text-white hover:bg-terracotta-dark";
const ENLACE_SECUNDARIO =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 font-semibold border border-line-strong bg-white text-ink hover:bg-paper";

export function DetalleDeSolicitudPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <DetalleDeSolicitud id={id} />;
}

/** El detalle de una solicitud propia: lo que se pidió, el precio estimado y en qué estado está. */
export function DetalleDeSolicitud({ id }: { id: string }) {
  const consulta = useSolicitud(id);

  if (consulta.isPending) return <Cargando texto="Buscando tu solicitud…" />;
  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <EstadoError
        mensajes={error.mensajes}
        // Una solicitud que no existe no se arregla reintentando.
        alReintentar={error.status === 404 ? undefined : () => void consulta.refetch()}
      />
    );
  }
  return <Contenido solicitud={consulta.data} />;
}

function Contenido({ solicitud }: { solicitud: Solicitud }) {
  const { estimacion } = solicitud;
  return (
    <section aria-labelledby="titulo-solicitud" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 id="titulo-solicitud" className="font-serif text-3xl">
          Solicitud N° {solicitud.numeroSolicitud}
        </h1>
        <Alerta tono="exito">
          {solicitud.estado === "Pendiente"
            ? `Recibimos tu solicitud. Está en revisión: te vamos a responder antes del ${formatearMomento(solicitud.fechaLimiteRespuesta)}.`
            : `Estado: ${solicitud.estado}.`}
        </Alerta>
        <p className="text-sm text-ink-soft">
          Pedido: {solicitud.tipoPedidoEtiqueta} · Enviada el{" "}
          {formatearMomento(solicitud.fechaSolicitud)}
        </p>
        {solicitud.puedeReenviar && (
          <Alerta tono="info">
            No pudimos responderla a tiempo. Podés reenviarla con los mismos datos.
          </Alerta>
        )}
        {solicitud.reenviadaComo && (
          <Alerta tono="info">
            Esta solicitud ya fue reenviada.{" "}
            <Link
              href={`/solicitud/${solicitud.reenviadaComo.id}`}
              className="font-semibold underline"
            >
              Ver la solicitud N° {solicitud.reenviadaComo.numero}
            </Link>
          </Alerta>
        )}
        {solicitud.motivoRechazo && (
          <Alerta
            tono="error"
            mensajes={[
              solicitud.motivoRechazo,
              ...(solicitud.mensajeRechazo ? [solicitud.mensajeRechazo] : []),
            ]}
          />
        )}
      </div>

      <dl className="grid gap-4 rounded-xl border border-line bg-paper p-5 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-ink-soft">Retiro en el local</dt>
          <dd className="text-lg font-semibold">
            {formatearMomento(solicitud.fechaRetiroSolicitada)} hs
          </dd>
        </div>
        {solicitud.cubierta && (
          <div>
            <dt className="text-sm text-ink-soft">Cubierta</dt>
            <dd className="text-lg font-semibold">{solicitud.cubierta}</dd>
          </div>
        )}
        {solicitud.tematica && (
          <div>
            <dt className="text-sm text-ink-soft">Temática y decoración</dt>
            <dd>{solicitud.tematica}</dd>
          </div>
        )}
        {solicitud.dedicatoria && (
          <div>
            <dt className="text-sm text-ink-soft">Dedicatoria</dt>
            <dd>{solicitud.dedicatoria}</dd>
          </div>
        )}
      </dl>

      {solicitud.pisos.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Pisos de la torta</caption>
            <thead className="bg-paper text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Piso
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Forma y tamaño
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Peso
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Porciones
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Sabor y relleno
                </th>
              </tr>
            </thead>
            <tbody>
              {solicitud.pisos.map((piso) => (
                <tr key={piso.numeroPiso} className="border-t border-line">
                  <td className="px-4 py-3">{piso.numeroPiso}</td>
                  <td className="px-4 py-3">
                    {piso.forma} · {piso.tamano}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">{piso.pesoKg} kg</td>
                  <td className="px-4 py-3 text-right">{piso.porciones}</td>
                  <td className="px-4 py-3">
                    {piso.sabor} · {piso.relleno}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {estimacion.items.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Mesa dulce</caption>
            <thead className="bg-paper text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Producto
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Unidades
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Subtotal
                </th>
              </tr>
            </thead>
            <tbody>
              {estimacion.items.map((item) => (
                <tr key={item.productoId} className="border-t border-line">
                  <td className="px-4 py-3">{item.nombre}</td>
                  <td className="px-4 py-3 text-right">{item.cantidad}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {formatearPrecio(item.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {solicitud.imagenes.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="font-semibold">Imágenes de referencia</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {solicitud.imagenes.map((imagen, indice) => (
              <li key={imagen.ruta}>
                {/* La dirección es temporal y firmada: no pasa por el optimizador de imágenes. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagen.url}
                  alt={`Imagen de referencia ${indice + 1}`}
                  className="aspect-square w-full rounded-lg border border-line object-cover"
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-baseline justify-between gap-4 rounded-xl border border-line bg-paper p-5">
        <span className="font-semibold">
          {estimacion.totalEstimado === null ? "Precio" : "Precio estimado"}
        </span>
        <span className="font-serif text-2xl">
          {estimacion.totalEstimado === null
            ? "A confirmar"
            : formatearPrecio(estimacion.totalEstimado)}
        </span>
      </div>
      <p className="text-sm text-ink-soft">
        El monto final lo define el negocio al revisar tu solicitud. La seña no se reintegra en caso
        de cancelación.
      </p>

      <div className="flex flex-wrap gap-3">
        {solicitud.puedeReenviar && (
          <Link href={`/solicitud/${solicitud.id}/reenviar`} className={ENLACE}>
            Reenviar solicitud
          </Link>
        )}
        <Link href="/mis-pedidos" className={solicitud.puedeReenviar ? ENLACE_SECUNDARIO : ENLACE}>
          Ver mis pedidos
        </Link>
        <Link href="/" className={ENLACE_SECUNDARIO}>
          Volver al inicio
        </Link>
      </div>
    </section>
  );
}
