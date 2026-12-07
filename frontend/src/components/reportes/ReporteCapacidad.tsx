"use client";

import Link from "next/link";
import { useState } from "react";
import { Boton } from "@/components/ui/Boton";
import { CampoCasilla, CampoSeleccion } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { rutaDeArchivo, useReporteCapacidad } from "@/hooks/useReportes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha, formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { ClienteResumen } from "@/types/clientes";
import type {
  EstadoActivoDelReporte,
  FiltrosReporteCapacidad,
  NivelCapacidad,
  ReporteCapacidad as Reporte,
} from "@/types/reportes";
import { ENLACE_DESCARGA, FiltroDeCliente, Indicador } from "./comunes";
import { BarrasHorizontales } from "./graficos";

const OPCIONES_DE_ESTADO: { valor: EstadoActivoDelReporte; etiqueta: string }[] = [
  { valor: "PendienteDeSena", etiqueta: "Pendiente de seña" },
  { valor: "Senado", etiqueta: "Señado" },
  { valor: "EnProduccion", etiqueta: "En producción" },
  { valor: "ListoParaEntrega", etiqueta: "Listo para retirar" },
];

/** Colores del indicador: el nivel lo decide el servidor. */
const ESTILO_NIVEL: Record<NivelCapacidad, { caja: string; barra: string }> = {
  Normal: { caja: "border-ok/40 bg-ok-bg text-ok", barra: "bg-ok" },
  Alerta: { caja: "border-amber-text/40 bg-butter text-amber-text", barra: "bg-amber-text" },
  Excedida: { caja: "border-error/40 bg-error-bg text-error", barra: "bg-error" },
  NoConfigurada: { caja: "border-border bg-muted text-ink-soft", barra: "bg-input" },
};

/** Suma días a una fecha `AAAA-MM-DD`, para pasar a la semana anterior o a la siguiente. */
function moverDias(fecha: string, dias: number): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

/** Reporte de Estado de Pedidos y Capacidad: los pedidos de una semana y la ocupación. */
export function ReporteCapacidad() {
  const [filtros, setFiltros] = useState<FiltrosReporteCapacidad>({
    semana: "",
    estado: "",
    clienteId: "",
    incluirTerminados: false,
  });
  const [cliente, setCliente] = useState<ClienteResumen | null>(null);
  const consulta = useReporteCapacidad(filtros);
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;
  const semana = consulta.data?.semana;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Estado de pedidos y capacidad</h1>
        <p className="text-ink-soft">
          Los pedidos que se retiran en la semana y cuánto de la capacidad semanal ocupan.
        </p>
      </header>

      <div className="flex flex-col gap-4 rounded-2xl border border-border p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Boton
            variante="secundario"
            disabled={!semana}
            onClick={() => semana && setFiltros({ ...filtros, semana: moverDias(semana.desde, -7) })}
          >
            ← Semana anterior
          </Boton>
          <p className="min-w-56 text-center font-semibold" aria-live="polite">
            {semana
              ? `Semana del ${formatearFecha(semana.desde)} al ${formatearFecha(semana.hasta)}${
                  semana.esLaActual ? " (actual)" : ""
                }`
              : "Semana en curso"}
          </p>
          <Boton
            variante="secundario"
            disabled={!semana}
            onClick={() => semana && setFiltros({ ...filtros, semana: moverDias(semana.desde, 7) })}
          >
            Semana siguiente →
          </Boton>
          {semana && !semana.esLaActual && (
            <Boton variante="texto" onClick={() => setFiltros({ ...filtros, semana: "" })}>
              Volver a la semana actual
            </Boton>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoSeleccion
            etiqueta="Estado"
            value={filtros.estado}
            error={error?.errores.estado?.[0]}
            onChange={(e) =>
              setFiltros({ ...filtros, estado: e.target.value as FiltrosReporteCapacidad["estado"] })
            }
          >
            <option value="">Todos los que siguen en curso</option>
            {OPCIONES_DE_ESTADO.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.etiqueta}
              </option>
            ))}
          </CampoSeleccion>
          <div className="flex items-end pb-2">
            <CampoCasilla
              etiqueta="Incluir entregados y cancelados"
              checked={filtros.incluirTerminados}
              disabled={filtros.estado !== ""}
              onChange={(e) => setFiltros({ ...filtros, incluirTerminados: e.target.checked })}
            />
          </div>
        </div>
        <FiltroDeCliente
          cliente={cliente}
          alCambiar={(elegido) => {
            setCliente(elegido);
            setFiltros({ ...filtros, clienteId: elegido?.id ?? "" });
          }}
        />
        {error?.errores.clienteId && (
          <p role="alert" className="text-sm font-medium text-error">
            {error.errores.clienteId[0]}
          </p>
        )}
        {consulta.data && consulta.data.pedidos.length > 0 && (
          <div>
            <a
              href={rutaDeArchivo("pedidos-capacidad", { ...filtros }, "pdf")}
              download
              className={ENLACE_DESCARGA}
            >
              Descargar PDF
            </a>
          </div>
        )}
      </div>

      {consulta.isPending ? (
        <Cargando texto="Armando el reporte…" />
      ) : consulta.isError ? (
        <EstadoError mensajes={error!.mensajes} alReintentar={() => void consulta.refetch()} />
      ) : (
        <ContenidoDelReporte reporte={consulta.data} />
      )}
    </div>
  );
}

function ContenidoDelReporte({ reporte }: { reporte: Reporte }) {
  return (
    <div className="flex flex-col gap-8">
      <IndicadorDeCapacidad capacidad={reporte.capacidad} />
      {reporte.pedidos.length > 0 && <PedidosPorDia dias={reporte.porDia} />}
      {reporte.pedidos.length === 0 ? (
        <EstadoVacio
          titulo="Sin pedidos activos para el período seleccionado."
          texto="Probá con otra semana o cambiá los filtros."
        />
      ) : (
        <>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Indicador etiqueta="Pedidos listados" valor={String(reporte.totales.cantidad)} />
            <Indicador etiqueta="Monto total" valor={formatearPrecio(reporte.totales.montoTotal)} />
          </dl>
          <TablaDePedidos pedidos={reporte.pedidos} />
        </>
      )}
    </div>
  );
}

function IndicadorDeCapacidad({ capacidad }: { capacidad: Reporte["capacidad"] }) {
  const estilo = ESTILO_NIVEL[capacidad.nivel];
  if (capacidad.porcentaje === null) {
    return (
      <section className={`flex flex-col gap-2 rounded-2xl border p-5 ${estilo.caja}`}>
        <h2 className="font-semibold">Capacidad semanal</h2>
        <p>{capacidad.mensaje}</p>
        <Link href="/panel/parametros" className="font-semibold underline">
          Ir a Parámetros
        </Link>
      </section>
    );
  }
  return (
    <section
      aria-labelledby="titulo-capacidad"
      className={`flex flex-col gap-3 rounded-2xl border p-5 ${estilo.caja}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titulo-capacidad" className="font-semibold">
          Capacidad semanal
        </h2>
        <p className="font-serif text-3xl">{capacidad.porcentaje.toLocaleString("es-AR")} %</p>
      </div>
      <div
        role="meter"
        aria-label="Ocupación de la semana"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, capacidad.porcentaje)}
        aria-valuetext={`${capacidad.porcentaje} %`}
        className="h-3 w-full overflow-hidden rounded-full bg-card/70"
      >
        <div
          className={`h-full rounded-full ${estilo.barra}`}
          style={{ width: `${Math.min(100, capacidad.porcentaje)}%` }}
        />
      </div>
      <p>
        {capacidad.pedidos} {capacidad.pedidos === 1 ? "pedido comprometido" : "pedidos comprometidos"} de{" "}
        {capacidad.capacidadMaxima} posibles. {capacidad.mensaje}
      </p>
      <p className="text-sm">
        Se cuentan todos los pedidos no cancelados que se retiran en la semana. Alerta desde el{" "}
        {capacidad.porcentajeAlerta} %. Es solo informativo: no impide tomar pedidos.
      </p>
    </section>
  );
}

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** Cómo se reparten en la semana los pedidos listados. */
function PedidosPorDia({ dias }: { dias: Reporte["porDia"] }) {
  return (
    <section aria-labelledby="titulo-por-dia" className="flex flex-col gap-3">
      <h2 id="titulo-por-dia" className="font-serif text-2xl">
        Retiros por día
      </h2>
      <BarrasHorizontales
        nombre="Retiros por día"
        barras={dias.map((dia, i) => ({
          clave: dia.fecha,
          etiqueta: DIAS[i],
          valor: dia.cantidad,
          texto: String(dia.cantidad),
        }))}
      />
    </section>
  );
}

function TablaDePedidos({ pedidos }: { pedidos: Reporte["pedidos"] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted text-ink-soft">
          <tr>
            <th className="px-4 py-3 font-semibold">N°</th>
            <th className="px-4 py-3 font-semibold">Cliente</th>
            <th className="px-4 py-3 font-semibold">Retiro</th>
            <th className="px-4 py-3 font-semibold">Estado</th>
            <th className="px-4 py-3 font-semibold">Qué se prepara</th>
            <th className="px-4 py-3 text-right font-semibold">Monto total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {pedidos.map((pedido) => (
            <tr key={pedido.id} className="hover:bg-secondary">
              <td className="px-4 py-3">
                <Link
                  href={`/panel/pedidos/${pedido.id}`}
                  aria-label={`Ver el pedido N° ${pedido.numero}`}
                  className="font-semibold text-terracotta-text hover:underline"
                >
                  {pedido.numero}
                </Link>
              </td>
              <td className="px-4 py-3">{pedido.cliente}</td>
              <td className="px-4 py-3">{formatearMomento(pedido.fechaEntrega)}</td>
              <td className="px-4 py-3">{pedido.estadoEtiqueta}</td>
              <td className="px-4 py-3">{pedido.descripcion}</td>
              <td className="px-4 py-3 text-right">{formatearPrecio(pedido.montoTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
