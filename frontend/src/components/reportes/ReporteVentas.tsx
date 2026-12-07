"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion } from "@/components/ui/Campo";
import { CampoFechaHora } from "@/components/ui/CampoFechaHora";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { rutaDeExportacion, useReporteVentas } from "@/hooks/useReportes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha, formatearPrecio } from "@/lib/formatos";
import type { ClienteResumen } from "@/types/clientes";
import type { FiltrosReporteVentas, ProductoVendido, ReporteVentas as Reporte } from "@/types/reportes";
import { ENLACE_DESCARGA, FiltroDeCategoria, FiltroDeCliente, Indicador, mesEnCurso } from "./comunes";
import { BarrasHorizontales, Largo } from "./graficos";

/** Reporte de Ventas por Período: filtros, indicadores, gráfico y detalle con corte de control. */
export function ReporteVentas() {
  const [borrador, setBorrador] = useState<FiltrosReporteVentas>(() => ({
    ...mesEnCurso(),
    canal: "",
    categoriaId: "",
    clienteId: "",
  }));
  const [aplicados, setAplicados] = useState<FiltrosReporteVentas>(borrador);
  const [cliente, setCliente] = useState<ClienteResumen | null>(null);
  const consulta = useReporteVentas(aplicados);
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Reporte de ventas</h1>
        <p className="text-ink-soft">
          Ventas de mostrador, compras de la tienda online y pedidos personalizados entregados en el período.
        </p>
      </header>

      <form
        noValidate
        className="flex flex-col gap-4 rounded-2xl border border-border p-5"
        onSubmit={(evento) => {
          evento.preventDefault();
          setAplicados({ ...borrador, clienteId: cliente?.id ?? "" });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CampoFechaHora
            etiqueta="Desde"
            value={borrador.desde}
            error={error?.errores.desde?.[0]}
            onChange={(valor) => setBorrador({ ...borrador, desde: valor })}
          />
          <CampoFechaHora
            etiqueta="Hasta"
            value={borrador.hasta}
            error={error?.errores.hasta?.[0]}
            onChange={(valor) => setBorrador({ ...borrador, hasta: valor })}
          />
          <CampoSeleccion
            etiqueta="Canal"
            value={borrador.canal}
            onChange={(e) =>
              setBorrador({ ...borrador, canal: e.target.value as FiltrosReporteVentas["canal"] })
            }
          >
            <option value="">Todos</option>
            <option value="Mostrador">Mostrador</option>
            <option value="TiendaOnline">Tienda online</option>
            <option value="PedidoPersonalizado">Pedidos personalizados</option>
          </CampoSeleccion>
          <FiltroDeCategoria
            valor={borrador.categoriaId}
            error={error?.errores.categoriaId?.[0]}
            alCambiar={(categoriaId) => setBorrador({ ...borrador, categoriaId })}
          />
        </div>
        <FiltroDeCliente cliente={cliente} alCambiar={setCliente} />
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" cargando={consulta.isFetching}>
            Generar reporte
          </Boton>
          {consulta.data && consulta.data.resumen.cantidad > 0 && (
            <>
              <a href={rutaDeExportacion(aplicados, "pdf")} download className={ENLACE_DESCARGA}>
                Descargar PDF
              </a>
              <a href={rutaDeExportacion(aplicados, "excel")} download className={ENLACE_DESCARGA}>
                Descargar Excel
              </a>
            </>
          )}
        </div>
      </form>

      {consulta.isPending ? (
        <Cargando texto="Armando el reporte…" />
      ) : consulta.isError ? (
        <EstadoError
          mensajes={comoErrorDeApi(consulta.error).mensajes}
          alReintentar={() => void consulta.refetch()}
        />
      ) : (
        <ContenidoDelReporte reporte={consulta.data} />
      )}
    </div>
  );
}

function ContenidoDelReporte({ reporte }: { reporte: Reporte }) {
  const { filtros, resumen } = reporte;
  const periodo = `${formatearFecha(filtros.desde)} al ${formatearFecha(filtros.hasta)}`;
  if (resumen.cantidad === 0) {
    return (
      <EstadoVacio
        titulo="Sin registros para el período seleccionado."
        texto={`No hubo ventas del ${periodo} con los filtros elegidos.`}
      />
    );
  }
  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-ink-soft">
        Período: {periodo} · Canal: {filtros.canal} · Categoría: {filtros.categoria} · Cliente:{" "}
        {filtros.cliente}
      </p>
      <dl className="grid gap-4 sm:grid-cols-3">
        <Indicador etiqueta="Total recaudado" valor={formatearPrecio(resumen.total)} />
        <Indicador etiqueta="Transacciones" valor={String(resumen.cantidad)} />
        <Indicador etiqueta="Ticket promedio" valor={formatearPrecio(resumen.ticketPromedio)} />
      </dl>

      <section aria-labelledby="titulo-canales" className="flex flex-col gap-3">
        <h2 id="titulo-canales" className="font-serif text-2xl">
          Por canal
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {reporte.porCanal.map((canal) => (
            <li key={canal.canal} className="flex flex-col gap-1 rounded-2xl border border-border p-4">
              <span className="text-sm text-ink-soft">{canal.etiqueta}</span>
              <span className="font-serif text-xl">{formatearPrecio(canal.total)}</span>
              <span className="text-sm">
                {canal.cantidad} {canal.cantidad === 1 ? "transacción" : "transacciones"} · {canal.porcentaje}{" "}
                %
              </span>
              <Largo ancho={`${canal.porcentaje}%`} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titulo-evolucion" className="flex flex-col gap-3">
        <h2 id="titulo-evolucion" className="font-serif text-2xl">
          Evolución {reporte.agrupacion === "dia" ? "por día" : "por semana"}
        </h2>
        <div className="h-72 w-full rounded-2xl border border-border p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={reporte.evolucion}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="etiqueta" tick={{ fontSize: 12 }} />
              <YAxis
                tick={{ fontSize: 12 }}
                tickFormatter={(valor: number) => formatearPrecio(valor)}
                width={90}
              />
              <Tooltip formatter={(valor) => [formatearPrecio(Number(valor)), "Recaudado"]} />
              <Bar dataKey="total" fill="var(--color-terracotta)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <MasVendidos
          titulo="Los 5 más vendidos por unidades"
          productos={reporte.masVendidosPorUnidades}
          valor={(p) => `${p.cantidad} u.`}
          medida={(p) => p.cantidad}
        />
        <MasVendidos
          titulo="Los 5 más vendidos por monto"
          productos={reporte.masVendidosPorMonto}
          valor={(p) => formatearPrecio(p.monto)}
          medida={(p) => p.monto}
        />
      </div>

      <DetalleConCortes reporte={reporte} />
    </div>
  );
}

function MasVendidos({
  titulo,
  productos,
  valor,
  medida,
}: {
  titulo: string;
  productos: ProductoVendido[];
  valor: (producto: ProductoVendido) => string;
  medida: (producto: ProductoVendido) => number;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-serif text-xl">{titulo}</h2>
      <BarrasHorizontales
        nombre={titulo}
        barras={productos.map((producto, i) => ({
          clave: producto.descripcion,
          etiqueta: `${i + 1}. ${producto.descripcion}`,
          valor: medida(producto),
          texto: valor(producto),
        }))}
      />
    </section>
  );
}

/** Detalle con corte de control: por canal y, dentro, por día, con sus subtotales. */
function DetalleConCortes({ reporte }: { reporte: Reporte }) {
  return (
    <section aria-labelledby="titulo-detalle" className="flex flex-col gap-3">
      <h2 id="titulo-detalle" className="font-serif text-2xl">
        Detalle
      </h2>
      {reporte.detalle.map((canal) => (
        <details key={canal.canal} className="rounded-2xl border border-border">
          <summary className="flex cursor-pointer flex-wrap justify-between gap-2 px-4 py-3 font-semibold">
            <span>{canal.etiqueta}</span>
            <span>
              {canal.cantidad} · ticket promedio {formatearPrecio(canal.ticketPromedio)} · {canal.porcentaje}{" "}
              % · {formatearPrecio(canal.total)}
            </span>
          </summary>
          <div className="overflow-x-auto px-4 pb-4">
            <table className="w-full text-left text-sm">
              <thead className="text-ink-soft">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Comprobante</th>
                  <th className="py-2 pr-3 font-semibold">Hora</th>
                  <th className="py-2 pr-3 font-semibold">Cliente</th>
                  <th className="py-2 pr-3 font-semibold">Medio de pago</th>
                  <th className="py-2 text-right font-semibold">Monto</th>
                </tr>
              </thead>
              {canal.dias.map((dia) => (
                <tbody key={dia.fecha}>
                  <tr className="border-t border-border">
                    <th colSpan={5} className="pt-3 pb-1 font-semibold">
                      Día {formatearFecha(dia.fecha)}
                    </th>
                  </tr>
                  {dia.transacciones.map((t) => (
                    <tr key={t.comprobante}>
                      <td className="py-1 pr-3">{t.comprobante}</td>
                      <td className="py-1 pr-3">{t.hora}</td>
                      <td className="py-1 pr-3">{t.cliente}</td>
                      <td className="py-1 pr-3">{t.medioPago}</td>
                      <td className="py-1 text-right">{formatearPrecio(t.monto)}</td>
                    </tr>
                  ))}
                  <tr className="text-ink-soft">
                    <td colSpan={4} className="py-1 pr-3 font-semibold">
                      Subtotal del día: {dia.cantidad}
                    </td>
                    <td className="py-1 text-right font-semibold">{formatearPrecio(dia.total)}</td>
                  </tr>
                </tbody>
              ))}
            </table>
          </div>
        </details>
      ))}
      <p className="flex justify-between rounded-xl bg-muted px-4 py-3 font-semibold">
        <span>
          Total general: {reporte.resumen.cantidad} · ticket promedio{" "}
          {formatearPrecio(reporte.resumen.ticketPromedio)}
        </span>
        <span>{formatearPrecio(reporte.resumen.total)}</span>
      </p>
    </section>
  );
}
