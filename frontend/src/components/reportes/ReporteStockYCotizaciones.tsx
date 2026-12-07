"use client";

import Link from "next/link";
import { useState } from "react";
import { formatearCantidad } from "@/components/insumos/cantidades";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion } from "@/components/ui/Campo";
import { CampoFechaHora } from "@/components/ui/CampoFechaHora";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import {
  rutaDeArchivo,
  useDetalleCotizacion,
  useHistorialCotizaciones,
  useProveedoresDeReporte,
  useReporteStock,
} from "@/hooks/useReportes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento } from "@/lib/formatos";
import type {
  DetalleSolicitudCotizacion,
  EstadoStockReporte,
  FiltrosHistorialCotizaciones,
  FiltrosReporteStock,
  ReporteStock,
  SolicitudDelHistorial,
} from "@/types/reportes";
import { ENLACE_DESCARGA, Indicador } from "./comunes";

const TONO_ESTADO_STOCK: Record<EstadoStockReporte, "ok" | "aviso" | "peligro"> = {
  Normal: "ok",
  Critico: "aviso",
  Agotado: "peligro",
};

/** Las filas que necesitan atención se resaltan. */
const FONDO_ESTADO_STOCK: Record<EstadoStockReporte, string> = {
  Normal: "",
  Critico: "bg-butter/60",
  Agotado: "bg-error-bg",
};

/** Cuántos insumos de una solicitud se muestran en la lista antes de resumir "y N más". */
const INSUMOS_A_LA_VISTA = 3;

/** Reporte de Stock de Insumos e Historial de Solicitudes de Cotización: dos secciones. */
export function ReporteStockYCotizaciones() {
  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Stock de insumos y cotizaciones</h1>
        <p className="text-ink-soft">
          El stock actual de cada insumo y las solicitudes de cotización que el sistema envió a los
          proveedores.
        </p>
      </header>
      <PanelDeStock />
      <HistorialDeCotizaciones />
    </div>
  );
}

function FiltroDeProveedor({
  valor,
  error,
  alCambiar,
}: {
  valor: string;
  error?: string;
  alCambiar: (proveedorId: string) => void;
}) {
  const proveedores = useProveedoresDeReporte();
  return (
    <CampoSeleccion
      etiqueta="Proveedor"
      value={valor}
      error={error}
      disabled={!proveedores.data}
      onChange={(e) => alCambiar(e.target.value)}
    >
      <option value="">Todos</option>
      {proveedores.data?.map((proveedor) => (
        <option key={proveedor.id} value={proveedor.id}>
          {proveedor.activo ? proveedor.nombre : `${proveedor.nombre} (dado de baja)`}
        </option>
      ))}
    </CampoSeleccion>
  );
}

function PanelDeStock() {
  const [filtros, setFiltros] = useState<FiltrosReporteStock>({ estado: "", proveedorId: "" });
  const consulta = useReporteStock(filtros);
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;

  return (
    <section aria-labelledby="titulo-stock" className="flex flex-col gap-4">
      <h2 id="titulo-stock" className="font-serif text-2xl">
        Stock actual
      </h2>
      <div className="flex flex-col gap-4 rounded-2xl border border-border p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoSeleccion
            etiqueta="Estado"
            value={filtros.estado}
            error={error?.errores.estado?.[0]}
            onChange={(e) =>
              setFiltros({ ...filtros, estado: e.target.value as FiltrosReporteStock["estado"] })
            }
          >
            <option value="">Todos</option>
            <option value="Normal">Normal</option>
            <option value="Critico">Crítico (bajo el mínimo)</option>
            <option value="Agotado">Agotado</option>
          </CampoSeleccion>
          <FiltroDeProveedor
            valor={filtros.proveedorId}
            error={error?.errores.proveedorId?.[0]}
            alCambiar={(proveedorId) => setFiltros({ ...filtros, proveedorId })}
          />
        </div>
        {consulta.data && consulta.data.insumos.length > 0 && (
          <div className="flex flex-wrap gap-3">
            <a href={rutaDeArchivo("stock-insumos", { ...filtros }, "pdf")} download className={ENLACE_DESCARGA}>
              Descargar PDF
            </a>
            <a
              href={rutaDeArchivo("stock-insumos", { ...filtros }, "excel")}
              download
              className={ENLACE_DESCARGA}
            >
              Descargar Excel
            </a>
          </div>
        )}
      </div>

      {consulta.isPending ? (
        <Cargando texto="Calculando el stock…" />
      ) : consulta.isError ? (
        <EstadoError mensajes={error!.mensajes} alReintentar={() => void consulta.refetch()} />
      ) : (
        <ContenidoDelStock reporte={consulta.data} />
      )}
    </section>
  );
}

/** Una sola barra con qué parte de los insumos está agotada, crítica o normal. */
function RepartoDelStock({ resumen }: { resumen: ReporteStock["resumen"] }) {
  if (resumen.total === 0) return null;
  const partes = [
    { nombre: "agotados", cantidad: resumen.agotado, color: "bg-error" },
    { nombre: "críticos", cantidad: resumen.critico, color: "bg-[#c48a2e]" },
    { nombre: "normales", cantidad: resumen.normal, color: "bg-[#4f6b22]" },
  ].filter((parte) => parte.cantidad > 0);
  return (
    <figure className="flex flex-col gap-2">
      <div
        role="img"
        aria-label={`Reparto del stock: ${partes.map((p) => `${p.cantidad} ${p.nombre}`).join(", ")}`}
        className="se-extiende flex h-4 gap-0.5 overflow-hidden rounded-sm"
      >
        {partes.map((parte) => (
          <span key={parte.nombre} className={parte.color} style={{ flexGrow: parte.cantidad }} />
        ))}
      </div>
      <figcaption aria-hidden="true" className="flex flex-wrap gap-x-4 text-sm text-ink-soft">
        {partes.map((parte) => (
          <span key={parte.nombre} className="flex items-center gap-1.5">
            <span className={`size-3 rounded-sm ${parte.color}`} />
            {parte.cantidad} {parte.nombre}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

function ContenidoDelStock({ reporte }: { reporte: ReporteStock }) {
  if (!reporte.hayInsumos) {
    return (
      <EstadoVacio
        titulo="No hay insumos registrados."
        texto="Cuando registres insumos, acá vas a ver su stock."
        accion={
          <Link href="/panel/insumos" className={ENLACE_DESCARGA}>
            Ir a Insumos
          </Link>
        }
      />
    );
  }
  const { resumen } = reporte;
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador etiqueta="Insumos listados" valor={String(resumen.total)} />
        <Indicador etiqueta="Agotados" valor={String(resumen.agotado)} />
        <Indicador etiqueta="Críticos (bajo el mínimo)" valor={String(resumen.critico)} />
        <Indicador etiqueta="Normales" valor={String(resumen.normal)} />
      </dl>
      <RepartoDelStock resumen={resumen} />
      {reporte.insumos.length === 0 ? (
        <EstadoVacio titulo="Ningún insumo coincide con los filtros." texto="Probá con otro estado o proveedor." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-semibold">Insumo</th>
                <th className="px-4 py-3 text-right font-semibold">Stock actual</th>
                <th className="px-4 py-3 text-right font-semibold">Mínimo</th>
                <th className="px-4 py-3 text-right font-semibold">Máximo</th>
                <th className="px-4 py-3 font-semibold">Proveedor principal</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {reporte.insumos.map((insumo) => (
                <tr key={insumo.id} className={FONDO_ESTADO_STOCK[insumo.estado]}>
                  <td className="px-4 py-3">
                    <Link
                      href={`/panel/insumos/${insumo.id}`}
                      className="font-semibold text-terracotta-text hover:underline"
                    >
                      {insumo.nombre}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-right">{formatearCantidad(insumo.stockActual, insumo.unidad)}</td>
                  <td className="px-4 py-3 text-right">
                    {formatearCantidad(insumo.stockMinimo, insumo.unidad, "Sin umbral")}
                  </td>
                  <td className="px-4 py-3 text-right">{formatearCantidad(insumo.stockMaximo, insumo.unidad)}</td>
                  <td className="px-4 py-3">{insumo.proveedor ?? "Sin asignar"}</td>
                  <td className="px-4 py-3">
                    <Insignia tono={TONO_ESTADO_STOCK[insumo.estado]}>{insumo.estadoEtiqueta}</Insignia>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const SIN_FILTROS_HISTORIAL: FiltrosHistorialCotizaciones = {
  proveedorId: "",
  desde: "",
  hasta: "",
  estado: "",
};

function HistorialDeCotizaciones() {
  const [borrador, setBorrador] = useState<FiltrosHistorialCotizaciones>(SIN_FILTROS_HISTORIAL);
  const [aplicados, setAplicados] = useState<FiltrosHistorialCotizaciones>(SIN_FILTROS_HISTORIAL);
  const [abierta, setAbierta] = useState<string | null>(null);
  const consulta = useHistorialCotizaciones(aplicados);
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;
  const hayErrorDeCampo = Boolean(error && Object.keys(error.errores).length > 0);

  return (
    <section aria-labelledby="titulo-historial" className="flex flex-col gap-4">
      <h2 id="titulo-historial" className="font-serif text-2xl">
        Historial de solicitudes de cotización
      </h2>
      <form
        noValidate
        className="flex flex-col gap-4 rounded-2xl border border-border p-5"
        onSubmit={(evento) => {
          evento.preventDefault();
          setAplicados(borrador);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FiltroDeProveedor
            valor={borrador.proveedorId}
            error={error?.errores.proveedorId?.[0]}
            alCambiar={(proveedorId) => setBorrador({ ...borrador, proveedorId })}
          />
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
            etiqueta="Estado"
            value={borrador.estado}
            error={error?.errores.estado?.[0]}
            onChange={(e) =>
              setBorrador({ ...borrador, estado: e.target.value as FiltrosHistorialCotizaciones["estado"] })
            }
          >
            <option value="">Todos</option>
            <option value="Enviada">Enviada</option>
            <option value="ErrorEnvio">Error de envío</option>
          </CampoSeleccion>
        </div>
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" cargando={consulta.isFetching}>
            Filtrar
          </Boton>
          {consulta.data && consulta.data.solicitudes.length > 0 && (
            <>
              <a
                href={rutaDeArchivo("solicitudes-cotizacion", { ...aplicados }, "pdf")}
                download
                className={ENLACE_DESCARGA}
              >
                Descargar PDF
              </a>
              <a
                href={rutaDeArchivo("solicitudes-cotizacion", { ...aplicados }, "excel")}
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
        <Cargando texto="Buscando las solicitudes…" />
      ) : consulta.isError ? (
        // Los errores de un filtro ya se muestran junto a su campo.
        hayErrorDeCampo ? null : (
          <EstadoError mensajes={error!.mensajes} alReintentar={() => void consulta.refetch()} />
        )
      ) : (
        <ListaDeSolicitudes
          haySolicitudes={consulta.data.haySolicitudes}
          solicitudes={consulta.data.solicitudes}
          alVer={setAbierta}
        />
      )}

      <DetalleDeSolicitud id={abierta} alCerrar={() => setAbierta(null)} />
    </section>
  );
}

function ListaDeSolicitudes({
  haySolicitudes,
  solicitudes,
  alVer,
}: {
  haySolicitudes: boolean;
  solicitudes: SolicitudDelHistorial[];
  alVer: (id: string) => void;
}) {
  if (!haySolicitudes) {
    return (
      <EstadoVacio
        titulo="Sin solicitudes de cotización generadas."
        texto="Activá la cotización automática en Parámetros y configurá el stock mínimo de los insumos: cuando uno baje del mínimo, el sistema le pide cotización a su proveedor."
        accion={
          <Link href="/panel/parametros" className={ENLACE_DESCARGA}>
            Ir a Parámetros
          </Link>
        }
      />
    );
  }
  if (solicitudes.length === 0) {
    return <EstadoVacio titulo="Ninguna solicitud coincide con los filtros." texto="Probá con otros filtros." />;
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted text-ink-soft">
          <tr>
            <th className="px-4 py-3 font-semibold">N°</th>
            <th className="px-4 py-3 font-semibold">Fecha y hora de envío</th>
            <th className="px-4 py-3 font-semibold">Proveedor</th>
            <th className="px-4 py-3 font-semibold">Insumos solicitados</th>
            <th className="px-4 py-3 font-semibold">Estado</th>
            <th className="px-4 py-3">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {solicitudes.map((solicitud) => {
            const resto = solicitud.insumos.length - INSUMOS_A_LA_VISTA;
            return (
              <tr key={solicitud.id} className="hover:bg-secondary">
                <td className="px-4 py-3 font-semibold">{solicitud.numero}</td>
                <td className="px-4 py-3">{formatearMomento(solicitud.fechaEnvio)}</td>
                <td className="px-4 py-3">{solicitud.proveedor}</td>
                <td className="px-4 py-3">
                  {solicitud.insumos.slice(0, INSUMOS_A_LA_VISTA).join(", ")}
                  {resto > 0 && ` y ${resto} más`}
                </td>
                <td className="px-4 py-3">
                  <Insignia tono={solicitud.estado === "Enviada" ? "ok" : "peligro"}>
                    {solicitud.estadoEtiqueta}
                  </Insignia>
                </td>
                <td className="px-4 py-3 text-right">
                  <Boton
                    variante="texto"
                    aria-label={`Ver el detalle de la solicitud N° ${solicitud.numero}`}
                    onClick={() => alVer(solicitud.id)}
                  >
                    Ver detalle
                  </Boton>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function DetalleDeSolicitud({ id, alCerrar }: { id: string | null; alCerrar: () => void }) {
  const consulta = useDetalleCotizacion(id);
  return (
    <Dialogo
      abierto={id !== null}
      titulo={consulta.data ? `Solicitud de cotización N° ${consulta.data.numero}` : "Solicitud de cotización"}
      alCerrar={alCerrar}
    >
      {consulta.isPending ? (
        <Cargando texto="Buscando la solicitud…" />
      ) : consulta.isError ? (
        <EstadoError
          mensajes={comoErrorDeApi(consulta.error).mensajes}
          alReintentar={() => void consulta.refetch()}
        />
      ) : (
        <ContenidoDelDetalle detalle={consulta.data} alCerrar={alCerrar} />
      )}
    </Dialogo>
  );
}

function ContenidoDelDetalle({
  detalle,
  alCerrar,
}: {
  detalle: DetalleSolicitudCotizacion;
  alCerrar: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-ink-soft">Enviada</dt>
        <dd>{formatearMomento(detalle.fechaEnvio)}</dd>
        <dt className="text-ink-soft">Proveedor</dt>
        <dd>{detalle.proveedor.nombre}</dd>
        <dt className="text-ink-soft">Contacto</dt>
        <dd>{detalle.proveedor.contacto ?? "—"}</dd>
        <dt className="text-ink-soft">Teléfono</dt>
        <dd>{detalle.proveedor.telefono ?? "—"}</dd>
        <dt className="text-ink-soft">Correo</dt>
        <dd className="break-all">{detalle.emailDestino}</dd>
        <dt className="text-ink-soft">Estado</dt>
        <dd>
          <Insignia tono={detalle.estado === "Enviada" ? "ok" : "peligro"}>{detalle.estadoEtiqueta}</Insignia>
        </dd>
      </dl>
      <table className="w-full text-left text-sm">
        <thead className="text-ink-soft">
          <tr>
            <th className="py-2 pr-3 font-semibold">Insumo</th>
            <th className="py-2 text-right font-semibold">Cantidad solicitada</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {detalle.items.map((item) => (
            <tr key={item.insumo}>
              <td className="py-2 pr-3">{item.insumo}</td>
              <td className="py-2 text-right">{formatearCantidad(item.cantidad, item.unidad)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {detalle.urlPdf ? (
        <a href={detalle.urlPdf} target="_blank" rel="noopener noreferrer" className={ENLACE_DESCARGA}>
          Ver el PDF enviado
        </a>
      ) : (
        <p className="text-sm text-ink-soft">El PDF de esta solicitud no está disponible.</p>
      )}
      <Boton variante="secundario" onClick={alCerrar}>
        Cerrar
      </Boton>
    </div>
  );
}
