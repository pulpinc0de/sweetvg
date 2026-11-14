"use client";

import Link from "next/link";
import { useState } from "react";
import { Funnel, FunnelChart, LabelList, ResponsiveContainer, Tooltip } from "recharts";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { rutaDeArchivo, useReporteCampana } from "@/hooks/useReportes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha, formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { EfectividadCampana, FiltrosReporteCampana, ReporteCampana as Reporte } from "@/types/reportes";
import { ENLACE_DESCARGA, Indicador, mesEnCurso } from "./comunes";

const TONO_ESTADO: Record<string, "ok" | "aviso" | "apagado"> = {
  Reactivado: "ok",
  Contactado: "aviso",
  NoRespondio: "apagado",
};

const COLORES_EMBUDO = ["var(--color-terracotta)", "var(--color-ok)", "var(--color-line-strong)"];

const tasa = (valor: number | null) => (valor === null ? "—" : `${valor.toLocaleString("es-AR")} %`);

/** Reporte de Efectividad de Campaña de Reactivación (MI-03). */
export function ReporteCampana() {
  const [borrador, setBorrador] = useState<FiltrosReporteCampana>(() => ({
    ...mesEnCurso(),
    ejecucionId: "",
  }));
  const [aplicados, setAplicados] = useState<FiltrosReporteCampana>(borrador);
  const consulta = useReporteCampana(aplicados);
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;
  const hayErrorDeCampo = Boolean(error && Object.keys(error.errores).length > 0);
  const ejecuciones = consulta.data?.ejecuciones ?? [];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Efectividad de la campaña de reactivación</h1>
        <p className="text-ink-soft">
          A cuántos clientes les escribió la campaña, cuántos volvieron a comprar dentro del plazo de
          seguimiento y cuánto compraron.
        </p>
      </header>

      <form
        noValidate
        className="flex flex-col gap-4 rounded-xl border border-line p-5"
        onSubmit={(evento) => {
          evento.preventDefault();
          setAplicados(borrador);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <CampoTexto
            etiqueta="Desde"
            type="date"
            value={borrador.desde}
            error={error?.errores.desde?.[0]}
            onChange={(e) => setBorrador({ ...borrador, desde: e.target.value, ejecucionId: "" })}
          />
          <CampoTexto
            etiqueta="Hasta"
            type="date"
            value={borrador.hasta}
            error={error?.errores.hasta?.[0]}
            onChange={(e) => setBorrador({ ...borrador, hasta: e.target.value, ejecucionId: "" })}
          />
          <CampoSeleccion
            etiqueta="Ejecución"
            value={borrador.ejecucionId}
            error={error?.errores.ejecucionId?.[0]}
            disabled={ejecuciones.length === 0}
            onChange={(e) => setBorrador({ ...borrador, ejecucionId: e.target.value })}
          >
            <option value="">Todas las del período</option>
            {ejecuciones.map((e) => (
              <option key={e.id} value={e.id}>
                {formatearMomento(e.fechaEjecucion)} (umbral {e.umbralAplicadoDias} días)
              </option>
            ))}
          </CampoSeleccion>
        </div>
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" cargando={consulta.isFetching}>
            Generar reporte
          </Boton>
          {consulta.data && consulta.data.resumen.contactados > 0 && (
            <>
              <a
                href={rutaDeArchivo("campana-reactivacion", { ...aplicados }, "pdf")}
                download
                className={ENLACE_DESCARGA}
              >
                Descargar PDF
              </a>
              <a
                href={rutaDeArchivo("campana-reactivacion", { ...aplicados }, "excel")}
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
        <Cargando texto="Armando el reporte…" />
      ) : consulta.isError ? (
        hayErrorDeCampo ? null : (
          <EstadoError mensajes={error?.mensajes ?? []} alReintentar={() => void consulta.refetch()} />
        )
      ) : (
        <ContenidoDelReporte reporte={consulta.data} />
      )}
    </div>
  );
}

function ContenidoDelReporte({ reporte }: { reporte: Reporte }) {
  const irAConfigurar = (
    <Link href="/panel/campana-reactivacion" className={ENLACE_DESCARGA}>
      Ir a la campaña de reactivación
    </Link>
  );
  if (!reporte.hayEjecuciones) {
    return (
      <EstadoVacio
        titulo="La campaña todavía no se ejecutó."
        texto="Configurala y activala: cuando corra, acá vas a ver sus resultados."
        accion={irAConfigurar}
      />
    );
  }
  if (reporte.ejecuciones.length === 0) {
    return (
      <EstadoVacio
        titulo="Sin campañas ejecutadas en el período seleccionado."
        texto={`No hubo ejecuciones del ${formatearFecha(reporte.filtros.desde)} al ${formatearFecha(reporte.filtros.hasta)}.`}
        accion={irAConfigurar}
      />
    );
  }
  const { resumen } = reporte;
  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-ink-soft">
        Período: {formatearFecha(reporte.filtros.desde)} al {formatearFecha(reporte.filtros.hasta)} ·
        Ejecución: {reporte.filtros.ejecucion} · Cuenta como reactivado quien compra dentro de los{" "}
        {reporte.diasSeguimiento} días siguientes al correo.
      </p>
      <section aria-labelledby="titulo-resumen" className="flex flex-col gap-4">
        <h2 id="titulo-resumen" className="sr-only">
          Resumen
        </h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Indicador etiqueta="Clientes contactados" valor={String(resumen.contactados)} />
          <Indicador etiqueta="Reactivados" valor={String(resumen.reactivados)} />
          <Indicador etiqueta="Tasa de reactivación" valor={tasa(resumen.tasaReactivacion)} />
          <Indicador etiqueta="No respondieron" valor={String(resumen.noRespondieron)} />
          <Indicador etiqueta="Todavía en seguimiento" valor={String(resumen.enSeguimiento)} />
          <Indicador etiqueta="Ventas atribuidas" valor={formatearPrecio(resumen.ventasAtribuidas)} />
        </dl>
      </section>

      {resumen.contactados > 0 && <Embudo efectividad={resumen} />}

      {reporte.porTipo.length > 0 && (
        <section aria-labelledby="titulo-por-tipo" className="flex flex-col gap-3">
          <h2 id="titulo-por-tipo" className="font-serif text-2xl">
            Por mensaje
          </h2>
          <ul className="grid gap-4 md:grid-cols-2">
            {reporte.porTipo.map((grupo) => (
              <li key={grupo.tipo} className="flex flex-col gap-2 rounded-xl border border-line p-5">
                <p className="font-serif text-xl">{grupo.etiqueta}</p>
                <p className="text-sm text-ink-soft">
                  {grupo.tipo === "SinCompras"
                    ? "Clientes registrados que nunca habían comprado."
                    : "Clientes que hacía tiempo no compraban."}
                </p>
                <p>
                  {grupo.efectividad.reactivados} de {grupo.efectividad.contactados} ·{" "}
                  <strong>{tasa(grupo.efectividad.tasaReactivacion)}</strong> ·{" "}
                  {formatearPrecio(grupo.efectividad.ventasAtribuidas)} en ventas
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <TablaDeClientes contactos={reporte.contactos} />
    </div>
  );
}

function Embudo({ efectividad }: { efectividad: EfectividadCampana }) {
  const datos = [
    { etapa: "Contactados", cantidad: efectividad.contactados },
    { etapa: "Reactivados", cantidad: efectividad.reactivados },
    { etapa: "No respondieron", cantidad: efectividad.noRespondieron },
  ].map((dato, i) => ({ ...dato, fill: COLORES_EMBUDO[i] }));
  return (
    <section aria-labelledby="titulo-embudo" className="flex flex-col gap-3">
      <h2 id="titulo-embudo" className="font-serif text-2xl">
        Embudo
      </h2>
      <p className="sr-only">{datos.map((d) => `${d.etapa}: ${d.cantidad}`).join(". ")}</p>
      <div className="h-64 w-full max-w-xl rounded-xl border border-line p-3" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <FunnelChart>
            <Tooltip />
            <Funnel dataKey="cantidad" nameKey="etapa" data={datos} isAnimationActive={false}>
              <LabelList position="right" dataKey="etapa" fill="var(--color-ink)" stroke="none" />
            </Funnel>
          </FunnelChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function TablaDeClientes({ contactos }: { contactos: Reporte["contactos"] }) {
  return (
    <section aria-labelledby="titulo-clientes" className="flex flex-col gap-3">
      <h2 id="titulo-clientes" className="font-serif text-2xl">
        Clientes contactados
      </h2>
      {contactos.length === 0 ? (
        <p className="rounded-lg bg-paper px-4 py-3 text-sm text-ink-soft">
          En las ejecuciones elegidas ningún cliente cumplía las condiciones para recibir el correo.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-semibold">Cliente</th>
                <th className="px-4 py-3 font-semibold">Mensaje</th>
                <th className="px-4 py-3 font-semibold">Contactado</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 font-semibold">Reactivación</th>
                <th className="px-4 py-3 text-right font-semibold">Compra de reactivación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {contactos.map((c) => (
                <tr key={`${c.cliente}-${c.fechaContacto}`}>
                  <td className="px-4 py-3 font-semibold">{c.cliente}</td>
                  <td className="px-4 py-3">{c.tipoMensajeEtiqueta}</td>
                  <td className="px-4 py-3">{formatearMomento(c.fechaContacto)}</td>
                  <td className="px-4 py-3">
                    <Insignia tono={TONO_ESTADO[c.estado] ?? "apagado"}>{c.estadoEtiqueta}</Insignia>
                  </td>
                  <td className="px-4 py-3">{formatearMomento(c.fechaReactivacion)}</td>
                  <td className="px-4 py-3 text-right">
                    {c.montoReactivacion === null ? "—" : formatearPrecio(c.montoReactivacion)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
