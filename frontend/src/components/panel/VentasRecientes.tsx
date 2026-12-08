"use client";

import Link from "next/link";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bloque } from "@/components/panel/Bloque";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useVentasDelInicio } from "@/hooks/useReportes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import { cn } from "@/lib/utils";
import type { VentasDelInicio } from "@/types/reportes";

// Con espacios que no se parten, para que el eje no corte el monto en dos líneas.
const enMiles = (valor: number) =>
  valor >= 1000 ? `$ ${Math.round(valor / 1000)} mil` : `$ ${valor}`;

/** Las ventas de los últimos 30 días, comparadas con los 30 anteriores. Solo la ve el Administrador. */
export function VentasRecientes({ className }: { className?: string }) {
  const ventas = useVentasDelInicio();

  return (
    <Bloque
      id="titulo-ventas"
      titulo="Ventas de los últimos 30 días"
      detalle="Mostrador, tienda online y pedidos entregados."
      accion={
        <Link href="/panel/reportes/ventas" className="text-sm font-semibold underline">
          Ver el reporte
        </Link>
      }
      orden={5}
      className={className}
    >
      {ventas.isPending ? (
        <Cargando texto="Cargando las ventas…" />
      ) : ventas.isError ? (
        <EstadoError
          mensajes={comoErrorDeApi(ventas.error).mensajes}
          alReintentar={() => void ventas.refetch()}
        />
      ) : ventas.data.cantidad === 0 ? (
        <EstadoVacio titulo="Todavía no hay ventas" texto="No hubo ventas en los últimos 30 días." />
      ) : (
        <Contenido ventas={ventas.data} />
      )}
    </Bloque>
  );
}

function Contenido({ ventas }: { ventas: VentasDelInicio }) {
  const { total, cantidad, variacion, evolucion } = ventas;
  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="font-serif text-4xl">{formatearPrecio(total)}</span>
        <span className="text-sm text-ink-soft">
          {cantidad} {cantidad === 1 ? "venta" : "ventas"}
        </span>
        {variacion !== null && (
          <span
            className={cn(
              "rounded-sm px-2 py-0.5 text-sm font-semibold",
              variacion < 0 ? "bg-error-bg text-error" : "bg-ok-bg text-ok",
            )}
          >
            {variacion < 0 ? "▼" : "▲"} {Math.abs(variacion).toLocaleString("es-AR")} % que los 30 días
            anteriores
          </span>
        )}
      </div>
      <div className="min-h-52 w-full flex-1">
        <ResponsiveContainer width="100%" height="100%" minHeight={208}>
          <AreaChart data={evolucion} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis dataKey="etiqueta" tick={{ fontSize: 12 }} tickLine={false} minTickGap={24} />
            <YAxis tick={{ fontSize: 12 }} tickFormatter={enMiles} axisLine={false} tickLine={false} width={72} />
            <Tooltip formatter={(valor) => [formatearPrecio(Number(valor)), "Vendido"]} />
            <Area
              type="monotone"
              dataKey="total"
              stroke="var(--color-terracotta)"
              strokeWidth={2}
              fill="var(--color-terracotta)"
              fillOpacity={0.14}
              activeDot={{ r: 5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
