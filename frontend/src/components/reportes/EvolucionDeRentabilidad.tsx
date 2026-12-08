"use client";

import { useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CampoSeleccion } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useCategoriasDeReporte, useEvolucionRentabilidad } from "@/hooks/useReportes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type { EvolucionRentabilidad, MesDeRentabilidad } from "@/types/reportes";
import { Indicador } from "./comunes";

const PERIODOS = [
  { meses: 3, etiqueta: "Últimos 3 meses" },
  { meses: 6, etiqueta: "Últimos 6 meses" },
  { meses: 12, etiqueta: "Último año" },
  { meses: 24, etiqueta: "Últimos 2 años" },
];

/** Dorado y verde: se distinguen también con daltonismo. */
const COLOR = { costo: "#c48a2e", ganancia: "#4f6b22", sinCosto: "#c9c2a0", compras: "#4a2f22" };

const SERIES = [
  { color: COLOR.costo, texto: "Costo de lo vendido" },
  { color: COLOR.ganancia, texto: "Ganancia" },
  { color: COLOR.sinCosto, texto: "Vendido sin costo registrado" },
];

const porcentaje = (margen: number | null) => (margen === null ? "—" : `${margen.toLocaleString("es-AR")} %`);

// Con espacios que no se parten, para que el eje no corte el monto en dos líneas.
const enMiles = (valor: number) =>
  Math.abs(valor) >= 1000 ? `$\u00a0${Math.round(valor / 1000)}\u00a0mil` : `$\u00a0${valor}`;

/** Cuánto se vendió, cuánto costó y cuánto quedó, mes a mes, en el período que se elija. */
export function EvolucionDeRentabilidad() {
  const [meses, setMeses] = useState(6);
  const [parte, setParte] = useState("");
  const categorias = useCategoriasDeReporte();
  const consulta = useEvolucionRentabilidad(meses, parte);

  return (
    <section
      aria-labelledby="titulo-mes-a-mes"
      className="flex flex-col gap-4 rounded-md border border-border bg-card p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="titulo-mes-a-mes" className="font-serif text-2xl">
            Ganancia mes a mes
          </h2>
          <p className="text-sm text-ink-soft">No usa los filtros de abajo.</p>
        </div>
        <div className="flex flex-wrap gap-3 *:w-52">
          <CampoSeleccion etiqueta="Ver" value={parte} onChange={(e) => setParte(e.target.value)}>
            <option value="">Todo</option>
            {categorias.data?.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>
                {categoria.nombre}
              </option>
            ))}
            <option value="tortas">Tortas personalizadas</option>
          </CampoSeleccion>
          <CampoSeleccion etiqueta="Período" value={meses} onChange={(e) => setMeses(Number(e.target.value))}>
            {PERIODOS.map((periodo) => (
              <option key={periodo.meses} value={periodo.meses}>
                {periodo.etiqueta}
              </option>
            ))}
          </CampoSeleccion>
        </div>
      </div>
      {consulta.isPending ? (
        <Cargando texto="Calculando la ganancia…" />
      ) : consulta.isError ? (
        <EstadoError
          mensajes={comoErrorDeApi(consulta.error).mensajes}
          alReintentar={() => void consulta.refetch()}
        />
      ) : consulta.data.total.vendido === 0 && !consulta.data.total.comprasInsumos ? (
        <EstadoVacio titulo="Todavía no hay datos" texto="No hubo movimientos en el período elegido." />
      ) : (
        <Contenido evolucion={consulta.data} />
      )}
    </section>
  );
}

function Contenido({ evolucion }: { evolucion: EvolucionRentabilidad }) {
  const { total, meses, avisoTortas } = evolucion;
  const conCompras = total.comprasInsumos !== null;
  const columnas = ["Vendido", "Costo", "Ganancia", "Margen", ...(conCompras ? ["Compras de insumos"] : [])];
  return (
    <>
      <dl className={`grid gap-3 sm:grid-cols-2 ${conCompras ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
        <Indicador etiqueta="Vendido" valor={formatearPrecio(total.vendido)} />
        <Indicador etiqueta="Costo de lo vendido" valor={formatearPrecio(total.costo)} />
        <Indicador etiqueta="Ganancia" valor={formatearPrecio(total.ganancia)} />
        <Indicador etiqueta="Margen" valor={porcentaje(total.margen)} />
        {total.comprasInsumos !== null && (
          <Indicador etiqueta="Compras de insumos" valor={formatearPrecio(total.comprasInsumos)} />
        )}
      </dl>

      <ul aria-label="Referencias del gráfico" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {SERIES.map((serie) => (
          <li key={serie.texto} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm" style={{ background: serie.color }} />
            {serie.texto}
          </li>
        ))}
        {conCompras && (
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="w-4 border-t-2 border-dashed" style={{ borderColor: COLOR.compras }} />
            Compras de insumos
          </li>
        )}
      </ul>
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {/* "sign": una pérdida baja desde cero en lugar de descontarse de la barra. */}
          <ComposedChart data={meses} stackOffset="sign" margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis dataKey="etiqueta" tick={{ fontSize: 12 }} tickLine={false} />
            <YAxis tick={{ fontSize: 12 }} tickFormatter={enMiles} axisLine={false} tickLine={false} width={72} />
            <Tooltip content={<DetalleDelMes />} />
            <Bar dataKey="costo" stackId="mes" fill={COLOR.costo} stroke="var(--color-card)" maxBarSize={48} />
            <Bar dataKey="ganancia" stackId="mes" fill={COLOR.ganancia} stroke="var(--color-card)" maxBarSize={48} />
            <Bar dataKey="sinCosto" stackId="mes" fill={COLOR.sinCosto} stroke="var(--color-card)" maxBarSize={48} />
            {conCompras && (
              <Line dataKey="comprasInsumos" stroke={COLOR.compras} strokeWidth={2} strokeDasharray="6 4" dot={{ r: 3 }} />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <details>
        <summary className="cursor-pointer text-sm font-semibold">Ver los números de cada mes</summary>
        <div className="overflow-x-auto pt-2">
          <table className="w-full text-left text-sm">
            <thead className="text-ink-soft">
              <tr>
                <th className="py-2 pr-3 font-semibold">Mes</th>
                {columnas.map((titulo) => (
                  <th key={titulo} className="py-2 pl-3 text-right font-semibold">
                    {titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {meses.map((mes) => (
                <tr key={mes.mes}>
                  <th className="py-2 pr-3 font-semibold">{mes.etiqueta}</th>
                  <td className="py-2 pl-3 text-right">{formatearPrecio(mes.vendido)}</td>
                  <td className="py-2 pl-3 text-right">{formatearPrecio(mes.costo)}</td>
                  <td className="py-2 pl-3 text-right">{formatearPrecio(mes.ganancia)}</td>
                  <td className="py-2 pl-3 text-right">{porcentaje(mes.margen)}</td>
                  {mes.comprasInsumos !== null && (
                    <td className="py-2 pl-3 text-right">{formatearPrecio(mes.comprasInsumos)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <ul className="flex flex-col gap-1 text-sm text-ink-soft">
        <li>
          La ganancia es lo vendido menos lo que costó elaborarlo.
          {conCompras && " Las compras de insumos se muestran aparte: lo comprado puede usarse en otro mes."}
        </li>
        {total.sinCosto > 0 && (
          <li className="text-amber-text">
            {formatearPrecio(total.sinCosto)} vendidos no tienen costo registrado y no entran en la ganancia.
          </li>
        )}
        {avisoTortas && <li className="text-amber-text">Tortas personalizadas: {avisoTortas}</li>}
      </ul>
    </>
  );
}

/** Lo que se ve al pasar por un mes. */
export function DetalleDelMes({ active, payload }: { active?: boolean; payload?: { payload: MesDeRentabilidad }[] }) {
  if (!active || !payload?.length) return null;
  const mes = payload[0].payload;
  return (
    <div className="rounded-md border border-border bg-card p-3 text-sm shadow-md">
      <p className="font-semibold">{mes.etiqueta}</p>
      <p>Vendido: {formatearPrecio(mes.vendido)}</p>
      <p>Costo: {formatearPrecio(mes.costo)}</p>
      <p>
        Ganancia: {formatearPrecio(mes.ganancia)} ({porcentaje(mes.margen)})
      </p>
      {mes.comprasInsumos !== null && <p>Compras de insumos: {formatearPrecio(mes.comprasInsumos)}</p>}
    </div>
  );
}
