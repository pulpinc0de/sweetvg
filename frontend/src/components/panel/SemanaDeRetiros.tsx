"use client";

import Link from "next/link";
import { useState } from "react";
import { Bloque } from "@/components/panel/Bloque";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useAgendaDelInicio } from "@/hooks/usePedidos";
import { comoErrorDeApi } from "@/lib/errores";
import { cn } from "@/lib/utils";
import type { DiaDeRetiros, RetiroDelDia } from "@/types/pedidos";

const enElDia = (fecha: string, opciones: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-AR", { ...opciones, timeZone: "UTC" }).format(new Date(`${fecha}T12:00:00Z`));

const diaCompleto = (fecha: string) => enElDia(fecha, { weekday: "long", day: "numeric", month: "long" });

const cantidadDeRetiros = (cantidad: number) =>
  cantidad === 0 ? "sin retiros" : cantidad === 1 ? "1 retiro" : `${cantidad} retiros`;

const rutaDe = (retiro: RetiroDelDia) =>
  retiro.tipo === "Pedido" ? `/panel/pedidos/${retiro.id}` : `/panel/ventas/${retiro.id}`;

/**
 * Lo que pasan a buscar en los próximos siete días. Se toca un día para ver su lista; arranca en el
 * primero que tiene algo.
 */
export function SemanaDeRetiros({ className }: { className?: string }) {
  const agenda = useAgendaDelInicio();
  const [elegido, setElegido] = useState<string | null>(null);

  return (
    <Bloque
      id="titulo-retiros"
      titulo="Retiros de la semana"
      detalle="Pedidos y compras online que pasan a buscar en los próximos 7 días."
      orden={0}
      className={className}
    >
      {agenda.isPending ? (
        <Cargando texto="Cargando los retiros…" />
      ) : agenda.isError ? (
        <EstadoError
          mensajes={comoErrorDeApi(agenda.error).mensajes}
          alReintentar={() => void agenda.refetch()}
        />
      ) : (
        <Calendario dias={agenda.data.dias} elegido={elegido} alElegir={setElegido} />
      )}
    </Bloque>
  );
}

function Calendario({
  dias,
  elegido,
  alElegir,
}: {
  dias: DiaDeRetiros[];
  elegido: string | null;
  alElegir: (fecha: string) => void;
}) {
  const dia =
    dias.find((d) => d.fecha === elegido) ?? dias.find((d) => d.retiros.length > 0) ?? dias[0];

  return (
    <>
      <div role="group" aria-label="Días" className="grid grid-cols-7 gap-1.5">
        {dias.map((d, indice) => {
          const activo = d.fecha === dia.fecha;
          const cantidad = d.retiros.length;
          return (
            <button
              key={d.fecha}
              type="button"
              aria-pressed={activo}
              aria-label={`${diaCompleto(d.fecha)}: ${cantidadDeRetiros(cantidad)}${d.noLaborable ? ", no laborable" : ""}`}
              onClick={() => alElegir(d.fecha)}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-md border px-1 py-2",
                activo
                  ? "border-ink bg-ink text-beige"
                  : d.noLaborable
                    ? "border-dashed border-border bg-muted text-ink-soft hover:border-primary"
                    : "border-border bg-background hover:border-primary",
              )}
            >
              <span className="text-xs font-semibold uppercase">
                {indice === 0 ? "Hoy" : enElDia(d.fecha, { weekday: "short" }).replace(".", "")}
              </span>
              <span className="font-serif text-2xl leading-none">{Number(d.fecha.slice(8))}</span>
              <span
                className={cn(
                  "flex h-5 min-w-5 items-center justify-center rounded-sm px-1 text-xs font-semibold",
                  cantidad > 0 ? "bg-primary text-primary-foreground" : "opacity-60",
                )}
              >
                {cantidad > 0 ? cantidad : "–"}
              </span>
            </button>
          );
        })}
      </div>

      {/* La clave hace que la lista vuelva a entrar al cambiar de día. */}
      <div key={dia.fecha} className="pagina-entra flex flex-col gap-2">
        <h3 className="text-sm font-semibold first-letter:uppercase">{diaCompleto(dia.fecha)}</h3>
        {dia.noLaborable && (
          <p className="text-sm text-amber-text">Día no laborable: {dia.noLaborable}</p>
        )}
        {dia.retiros.length === 0 ? (
          <p className="text-sm text-ink-soft">No hay retiros para este día.</p>
        ) : (
          <ul className="flex max-h-64 flex-col divide-y divide-border overflow-y-auto">
            {dia.retiros.map((retiro) => (
              <li key={retiro.id}>
                <Link
                  href={rutaDe(retiro)}
                  className="flex items-center gap-3 rounded-sm px-2 py-2 hover:bg-muted"
                >
                  <span className="w-12 shrink-0 font-serif text-lg">{retiro.hora}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{retiro.cliente}</span>
                    <span className="truncate text-sm text-ink-soft">
                      {retiro.tipo === "Pedido" ? `Pedido N° ${retiro.numero} · ` : `Venta N° ${retiro.numero} · `}
                      {retiro.detalle}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-sm bg-oliva-claro px-2 py-0.5 text-xs font-semibold text-bosque">
                    {retiro.estadoEtiqueta}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
