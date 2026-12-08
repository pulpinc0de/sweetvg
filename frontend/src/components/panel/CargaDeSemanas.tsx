"use client";

import { Bloque } from "@/components/panel/Bloque";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useAgendaDelInicio } from "@/hooks/usePedidos";
import { comoErrorDeApi } from "@/lib/errores";
import { cn } from "@/lib/utils";

const diaCorto = (fecha: string) => `${Number(fecha.slice(8))}/${Number(fecha.slice(5, 7))}`;

/** Los pedidos de esta semana y las siguientes frente a la capacidad. Solo informa. */
export function CargaDeSemanas({ className }: { className?: string }) {
  const agenda = useAgendaDelInicio();
  const semanas = agenda.data?.semanas ?? [];
  const capacidad = semanas[0]?.capacidadMaxima ?? 0;
  const umbral = agenda.data?.umbralAlerta ?? 0;
  // El alto del gráfico es la capacidad; si una semana la pasa, manda esa semana.
  const tope = Math.max(capacidad, ...semanas.map((s) => s.pedidos), 1);

  return (
    <Bloque
      id="titulo-carga"
      titulo="Carga que viene"
      detalle="Pedidos por semana."
      orden={4}
      className={className}
    >
      {agenda.isPending ? (
        <Cargando texto="Cargando la carga…" />
      ) : agenda.isError ? (
        <EstadoError
          mensajes={comoErrorDeApi(agenda.error).mensajes}
          alReintentar={() => void agenda.refetch()}
        />
      ) : (
        <div className="flex flex-1 flex-col gap-2">
          <div className="relative min-h-32 flex-1">
            <ul className="absolute inset-0 grid grid-cols-4 gap-3" aria-label="Pedidos por semana">
              {semanas.map((semana) => (
                <li
                  key={semana.desde}
                  title={`Semana del ${diaCorto(semana.desde)}: ${semana.pedidos} de ${semana.capacidadMaxima} pedidos`}
                  className="flex h-full flex-col justify-end"
                >
                  <div className="relative h-[calc(100%-1.5rem)]">
                    <div
                      className={cn(
                        "crece absolute inset-x-0 bottom-0 rounded-t-sm",
                        semana.alerta ? "bg-amber-text" : "bg-primary",
                      )}
                      style={{ height: `${(semana.pedidos / tope) * 100}%` }}
                    />
                    <span
                      className="absolute inset-x-0 text-center text-sm font-semibold"
                      style={{ bottom: `calc(${(semana.pedidos / tope) * 100}% + 2px)` }}
                    >
                      {semana.alerta && <span aria-hidden="true">⚠ </span>}
                      {semana.pedidos}
                      <span className="sr-only">
                        {" "}
                        pedidos en la semana del {diaCorto(semana.desde)}
                        {semana.alerta ? ", cerca de la capacidad" : ""}
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            {umbral > 0 && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 top-6">
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 border-t border-dashed border-ink-soft"
                  style={{ bottom: `${(umbral / tope) * 100}%` }}
                />
              </div>
            )}
          </div>
          <div aria-hidden="true" className="grid grid-cols-4 gap-3 border-t border-border pt-1">
            {semanas.map((semana, indice) => (
              <span key={semana.desde} className="text-center text-xs text-ink-soft">
                {indice === 0 ? "Esta" : diaCorto(semana.desde)}
              </span>
            ))}
          </div>
          <p className="text-xs text-ink-soft">
            Capacidad: {capacidad} por semana. La línea punteada marca el aviso.
            {semanas.some((s) => s.alerta) && " Con ⚠, las semanas que ya lo alcanzaron."}
          </p>
        </div>
      )}
    </Bloque>
  );
}
