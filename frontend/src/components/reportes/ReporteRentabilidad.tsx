"use client";

import { useState } from "react";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion } from "@/components/ui/Campo";
import { CampoFechaHora } from "@/components/ui/CampoFechaHora";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { rutaDeArchivo, useProductosDeReporte, useReporteRentabilidad } from "@/hooks/useReportes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha, formatearPrecio } from "@/lib/formatos";
import type {
  FiltrosReporteRentabilidad,
  ProductoRentable,
  Rentabilidad,
  ReporteRentabilidad as Reporte,
} from "@/types/reportes";
import { ENLACE_DESCARGA, FiltroDeCategoria, Indicador, mesEnCurso } from "./comunes";
import { EvolucionDeRentabilidad } from "./EvolucionDeRentabilidad";
import { BarrasHorizontales } from "./graficos";

const SIN_COSTO = "Sin costo registrado";

const montoOSinCosto = (monto: number | null) => (monto === null ? SIN_COSTO : formatearPrecio(monto));

/** Reporte de Rentabilidad por Producto/Categoría: lo vendido frente a lo que costó elaborarlo. */
export function ReporteRentabilidad() {
  const [borrador, setBorrador] = useState<FiltrosReporteRentabilidad>(() => ({
    ...mesEnCurso(),
    canal: "",
    categoriaId: "",
    productoId: "",
  }));
  const [aplicados, setAplicados] = useState<FiltrosReporteRentabilidad>(borrador);
  const consulta = useReporteRentabilidad(aplicados);
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;
  const hayErrorDeCampo = Boolean(error && Object.keys(error.errores).length > 0);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Rentabilidad por producto</h1>
        <p className="text-ink-soft">
          Cuánto se ganó con cada producto y categoría en el período, comparando lo que se vendió con lo
          que costó elaborarlo.
        </p>
      </header>

      <EvolucionDeRentabilidad />

      <form
        noValidate
        className="flex flex-col gap-4 rounded-2xl border border-border p-5"
        onSubmit={(evento) => {
          evento.preventDefault();
          setAplicados(borrador);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
            error={error?.errores.canal?.[0]}
            onChange={(e) =>
              setBorrador({ ...borrador, canal: e.target.value as FiltrosReporteRentabilidad["canal"] })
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
            alCambiar={(categoriaId) => setBorrador({ ...borrador, categoriaId, productoId: "" })}
          />
          <FiltroDeProducto
            valor={borrador.productoId}
            categoriaId={borrador.categoriaId}
            error={error?.errores.productoId?.[0]}
            alCambiar={(productoId) => setBorrador({ ...borrador, productoId })}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" cargando={consulta.isFetching}>
            Generar reporte
          </Boton>
          {consulta.data?.hayVentas && (
            <>
              <a href={rutaDeArchivo("rentabilidad", { ...aplicados }, "pdf")} download className={ENLACE_DESCARGA}>
                Descargar PDF
              </a>
              <a
                href={rutaDeArchivo("rentabilidad", { ...aplicados }, "excel")}
                download
                className={ENLACE_DESCARGA}
              >
                Descargar Excel
              </a>
            </>
          )}
        </div>
      </form>

      {consulta.isPending ? (
        <Cargando texto="Calculando la rentabilidad…" />
      ) : consulta.isError ? (
        // Los errores de un filtro ya se muestran junto a su campo.
        hayErrorDeCampo ? null : (
          <EstadoError mensajes={error!.mensajes} alReintentar={() => void consulta.refetch()} />
        )
      ) : (
        <ContenidoDelReporte reporte={consulta.data} />
      )}
    </div>
  );
}

/** Los productos de la categoría elegida (o todos). */
function FiltroDeProducto({
  valor,
  categoriaId,
  error,
  alCambiar,
}: {
  valor: string;
  categoriaId: string;
  error?: string;
  alCambiar: (productoId: string) => void;
}) {
  const productos = useProductosDeReporte();
  const opciones = (productos.data ?? []).filter((p) => !categoriaId || p.categoriaId === categoriaId);
  return (
    <CampoSeleccion
      etiqueta="Producto"
      value={valor}
      error={error}
      disabled={!productos.data}
      onChange={(e) => alCambiar(e.target.value)}
    >
      <option value="">Todos</option>
      {opciones.map((producto) => (
        <option key={producto.id} value={producto.id}>
          {producto.nombre}
        </option>
      ))}
    </CampoSeleccion>
  );
}

/** El margen con su signo: en rojo si es negativo. */
function Margen({ valor }: { valor: number | null }) {
  if (valor === null) return <span className="text-ink-soft">—</span>;
  return (
    <span className={valor < 0 ? "font-semibold text-error" : undefined}>{valor.toLocaleString("es-AR")} %</span>
  );
}

function ContenidoDelReporte({ reporte }: { reporte: Reporte }) {
  const { filtros, resumen } = reporte;
  const periodo = `${formatearFecha(filtros.desde)} al ${formatearFecha(filtros.hasta)}`;
  if (!reporte.hayVentas) {
    return (
      <EstadoVacio
        titulo="Sin ventas en el período seleccionado."
        texto={`No hubo ventas del ${periodo} con los filtros elegidos.`}
      />
    );
  }
  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-ink-soft">
        Período: {periodo} · Canal: {filtros.canal} · Categoría: {filtros.categoria} · Producto:{" "}
        {filtros.producto}
      </p>
      <section aria-labelledby="titulo-resumen" className="flex flex-col gap-3">
        <h2 id="titulo-resumen" className="sr-only">
          Resumen
        </h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Indicador etiqueta="Ingresos" valor={formatearPrecio(resumen.ingresos)} />
          <Indicador etiqueta="Costo" valor={montoOSinCosto(resumen.costo)} />
          <Indicador etiqueta="Ganancia" valor={montoOSinCosto(resumen.ganancia)} />
          <Indicador
            etiqueta="Margen sobre ventas"
            valor={resumen.margen === null ? "—" : `${resumen.margen.toLocaleString("es-AR")} %`}
          />
        </dl>
        <p className="text-sm text-ink-soft">
          El margen sobre ventas es la ganancia dividida por los ingresos. Es distinto del margen de la ficha
          del producto, que se calcula sobre el costo.
        </p>
        {resumen.ingresosSinCosto > 0 && (
          <p className="rounded-xl bg-butter px-4 py-3 text-sm text-amber-text">
            {formatearPrecio(resumen.ingresosSinCosto)} de ingresos corresponden a ventas sin costo registrado:
            se cuentan en los ingresos, pero no en el costo ni en el margen.
          </p>
        )}
      </section>

      <GananciaPorCategoria reporte={reporte} />
      {reporte.categorias.length > 0 && <TablaDeCategorias reporte={reporte} />}
      {reporte.productos.length > 0 && <TablaDeProductos productos={reporte.productos} />}
      {reporte.tortas && <LineaDeTortas tortas={reporte.tortas} />}
      {reporte.senasRetenidas && reporte.senasRetenidas.pedidos.length > 0 && (
        <SenasRetenidas senas={reporte.senasRetenidas} />
      )}
    </div>
  );
}

/** Para comparar: cada categoría y, aparte, las tortas personalizadas. */
function GananciaPorCategoria({ reporte }: { reporte: Reporte }) {
  const partes = [
    ...reporte.categorias.map((c) => ({ clave: c.categoriaId, etiqueta: c.nombre, ganancia: c.ganancia })),
    { clave: "tortas", etiqueta: "Tortas personalizadas", ganancia: reporte.tortas?.ganancia ?? null },
  ];
  const barras = partes.flatMap(({ clave, etiqueta, ganancia }) =>
    ganancia === null ? [] : [{ clave, etiqueta, valor: ganancia, texto: formatearPrecio(ganancia) }],
  );
  if (barras.length === 0) return null;
  return (
    <section aria-labelledby="titulo-ganancia-categoria" className="flex flex-col gap-3">
      <h2 id="titulo-ganancia-categoria" className="font-serif text-2xl">
        Ganancia por categoría
      </h2>
      <BarrasHorizontales nombre="Ganancia por categoría" barras={barras} />
    </section>
  );
}

function CeldasDeRentabilidad({ datos }: { datos: Rentabilidad }) {
  return (
    <>
      <td className="px-4 py-3 text-right">{formatearPrecio(datos.ingresos)}</td>
      <td className="px-4 py-3 text-right">{montoOSinCosto(datos.costo)}</td>
      <td className="px-4 py-3 text-right">{datos.ganancia === null ? "—" : formatearPrecio(datos.ganancia)}</td>
      <td className="px-4 py-3 text-right">
        <Margen valor={datos.margen} />
      </td>
    </>
  );
}

const ENCABEZADOS_DE_RENTABILIDAD = (
  <>
    <th className="px-4 py-3 text-right font-semibold">Ingresos</th>
    <th className="px-4 py-3 text-right font-semibold">Costo</th>
    <th className="px-4 py-3 text-right font-semibold">Ganancia</th>
    <th className="px-4 py-3 text-right font-semibold">Margen</th>
  </>
);

function TablaDeCategorias({ reporte }: { reporte: Reporte }) {
  return (
    <section aria-labelledby="titulo-categorias" className="flex flex-col gap-3">
      <h2 id="titulo-categorias" className="font-serif text-2xl">
        Por categoría
      </h2>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted text-ink-soft">
            <tr>
              <th className="px-4 py-3 font-semibold">Categoría</th>
              <th className="px-4 py-3 text-right font-semibold">Productos</th>
              {ENCABEZADOS_DE_RENTABILIDAD}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {reporte.categorias.map((categoria) => (
              <tr key={categoria.categoriaId}>
                <td className="px-4 py-3 font-semibold">{categoria.nombre}</td>
                <td className="px-4 py-3 text-right">{categoria.productos}</td>
                <CeldasDeRentabilidad datos={categoria} />
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-input bg-muted font-semibold">
            <tr>
              <td className="px-4 py-3">Total productos</td>
              <td className="px-4 py-3 text-right">{reporte.productos.length}</td>
              <CeldasDeRentabilidad datos={reporte.totalProductos} />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

function TablaDeProductos({ productos }: { productos: ProductoRentable[] }) {
  return (
    <section aria-labelledby="titulo-productos" className="flex flex-col gap-3">
      <h2 id="titulo-productos" className="font-serif text-2xl">
        Por producto
      </h2>
      <p className="text-sm text-ink-soft">De mayor a menor margen. Desplegá un producto para ver sus presentaciones.</p>
      {productos.map((producto) => (
        <details key={producto.productoId} className="rounded-2xl border border-border">
          <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{producto.nombre}</span>
              <span className="text-sm text-ink-soft">{producto.categoria}</span>
              {producto.costoCambio && <Insignia tono="aviso">Cambió el costo</Insignia>}
              {producto.costo === null && <Insignia tono="apagado">{SIN_COSTO}</Insignia>}
            </span>
            <span className="text-sm">
              {formatearPrecio(producto.ingresos)} · ganancia{" "}
              {producto.ganancia === null ? "—" : formatearPrecio(producto.ganancia)} ·{" "}
              <Margen valor={producto.margen} />
            </span>
          </summary>
          <div className="overflow-x-auto px-4 pb-4">
            <table className="w-full text-left text-sm">
              <thead className="text-ink-soft">
                <tr>
                  <th className="px-4 py-2 font-semibold">Presentación</th>
                  <th className="px-4 py-2 text-right font-semibold">Unidades</th>
                  {ENCABEZADOS_DE_RENTABILIDAD}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {producto.presentaciones.map((p) => (
                  <tr key={p.modalidadId}>
                    <td className="px-4 py-3">
                      <span className="flex flex-wrap items-center gap-2">
                        {p.nombre}
                        {p.costoCambio && <Insignia tono="aviso">Cambió el costo en el período</Insignia>}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">{p.unidades}</td>
                    <CeldasDeRentabilidad datos={p} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ))}
    </section>
  );
}

function LineaDeTortas({ tortas }: { tortas: NonNullable<Reporte["tortas"]> }) {
  return (
    <section aria-labelledby="titulo-tortas" className="flex flex-col gap-3 rounded-2xl border border-border p-5">
      <h2 id="titulo-tortas" className="font-serif text-2xl">
        Tortas personalizadas
      </h2>
      <p className="text-sm text-ink-soft">{tortas.leyenda}</p>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador etiqueta="Tortas entregadas" valor={String(tortas.unidades)} />
        <Indicador etiqueta="Ingresos" valor={formatearPrecio(tortas.ingresos)} />
        <Indicador etiqueta="Costo estimado" valor={montoOSinCosto(tortas.costo)} />
        <Indicador
          etiqueta="Margen sobre ventas"
          valor={tortas.margen === null ? "—" : `${tortas.margen.toLocaleString("es-AR")} %`}
        />
      </dl>
      {tortas.ingresosSinCosto > 0 && (
        <p className="text-sm text-ink-soft">
          {formatearPrecio(tortas.ingresosSinCosto)} corresponden a tortas sin estimación de costo.
        </p>
      )}
    </section>
  );
}

function SenasRetenidas({ senas }: { senas: NonNullable<Reporte["senasRetenidas"]> }) {
  return (
    <section aria-labelledby="titulo-senas" className="flex flex-col gap-3">
      <h2 id="titulo-senas" className="font-serif text-2xl">
        Señas retenidas
      </h2>
      <p className="text-sm text-ink-soft">
        De los pedidos cancelados en el período: son ingresos sin costo asociado y no entran en los totales de
        arriba.
      </p>
      <ul className="flex flex-col gap-2">
        {senas.pedidos.map((sena) => (
          <li key={sena.pedido} className="flex flex-wrap justify-between gap-2 rounded-xl bg-muted px-4 py-2">
            <span>
              {sena.pedido} · {sena.cliente} · cancelado el {formatearFecha(sena.fecha)}
            </span>
            <span className="font-semibold">{formatearPrecio(sena.monto)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between rounded-xl bg-muted px-4 py-3 font-semibold">
        <span>Total de señas retenidas</span>
        <span>{formatearPrecio(senas.total)}</span>
      </p>
    </section>
  );
}
