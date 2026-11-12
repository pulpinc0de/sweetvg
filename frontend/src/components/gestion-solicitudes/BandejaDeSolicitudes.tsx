"use client";

import Link from "next/link";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useBandejaDeSolicitudes } from "@/hooks/useGestionSolicitudes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento } from "@/lib/formatos";

const MINUTOS_POR_HORA = 60;
const MINUTOS_POR_DIA = 24 * MINUTOS_POR_HORA;

/** Cuánto falta para que venza el plazo de respuesta, en lenguaje natural. El cálculo es del servidor. */
export function describirEspera(minutos: number): string {
  if (minutos <= 0) return "Plazo vencido";
  if (minutos < MINUTOS_POR_HORA) return `Vence en ${minutos} min`;
  if (minutos < MINUTOS_POR_DIA) return `Vence en ${Math.floor(minutos / MINUTOS_POR_HORA)} h`;
  const dias = Math.floor(minutos / MINUTOS_POR_DIA);
  return `Vence en ${dias} ${dias === 1 ? "día" : "días"}`;
}

/** "Solicitudes pendientes": lo que espera la respuesta del negocio, con el plazo que queda. */
export function BandejaDeSolicitudes() {
  const consulta = useBandejaDeSolicitudes();

  return (
    <section aria-labelledby="titulo-bandeja" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 id="titulo-bandeja" className="font-serif text-3xl">
          Solicitudes pendientes
        </h1>
        <p className="text-ink-soft">
          Pedidos personalizados que esperan tu respuesta. Si no se responden a tiempo, vencen.
        </p>
      </header>

      <Contenido consulta={consulta} />
    </section>
  );
}

function Contenido({ consulta }: { consulta: ReturnType<typeof useBandejaDeSolicitudes> }) {
  if (consulta.isPending) return <Cargando texto="Buscando las solicitudes…" />;
  if (consulta.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  }

  const solicitudes = consulta.data;
  if (solicitudes.length === 0) {
    return (
      <EstadoVacio
        titulo="No hay solicitudes pendientes"
        texto="Cuando un cliente envíe una solicitud, la vas a ver acá."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {solicitudes.map((solicitud) => {
        const urgente = solicitud.minutosParaResponder < MINUTOS_POR_DIA;
        return (
          <li key={solicitud.id} className="rounded-xl border border-line bg-white">
            <Link
              href={`/panel/solicitudes/${solicitud.id}`}
              className="flex flex-col gap-3 rounded-xl p-4 hover:bg-paper"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-serif text-xl">
                  Solicitud N° {solicitud.numeroSolicitud} · {solicitud.cliente}
                </span>
                <Insignia tono={urgente ? "aviso" : "ok"}>
                  {describirEspera(solicitud.minutosParaResponder)}
                </Insignia>
              </div>
              <dl className="grid gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-ink-soft">Pedido</dt>
                  <dd className="font-semibold">{solicitud.tipoPedidoEtiqueta}</dd>
                </div>
                <div>
                  <dt className="text-ink-soft">Retiro pedido para</dt>
                  <dd className="font-semibold">
                    {formatearMomento(solicitud.fechaRetiroSolicitada)} hs
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-soft">Responder antes del</dt>
                  <dd className="font-semibold">
                    {formatearMomento(solicitud.fechaLimiteRespuesta)} hs
                  </dd>
                </div>
              </dl>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
