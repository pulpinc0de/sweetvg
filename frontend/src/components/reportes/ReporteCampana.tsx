"use client";

import Link from "next/link";
import { useState } from "react";
import { Funnel, FunnelChart, LabelList, ResponsiveContainer, Tooltip } from "recharts";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion } from "@/components/ui/Campo";
import { CampoFechaHora } from "@/components/ui/CampoFechaHora";
import { ConfirmarAccion } from "@/components/ui/ConfirmarAccion";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useUsarPorcentajeRecomendado } from "@/hooks/useCampana";
import { rutaDeArchivo, useReporteCampana } from "@/hooks/useReportes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha, formatearMomento, formatearPrecio } from "@/lib/formatos";
import type {
  ComparacionDeGrupo,
  EfectividadCampana,
  FiltrosReporteCampana,
  ReporteCampana as Reporte,
} from "@/types/reportes";
import { ENLACE_DESCARGA, Indicador, mesEnCurso } from "./comunes";

const TONO_ESTADO: Record<string, "ok" | "aviso" | "apagado"> = {
  Reactivado: "ok",
  Contactado: "aviso",
  NoRespondio: "apagado",
};

const COLORES_EMBUDO = ["var(--color-terracotta)", "var(--color-ok)", "var(--color-input)"];

const tasa = (valor: number | null) => (valor === null ? "—" : `${valor.toLocaleString("es-AR")} %`);
const porcentaje = (valor: number) => `${valor.toLocaleString("es-AR")}%`;

/** Qué se le escribe a cada grupo. */
const DESCRIPCION_GRUPO: Record<string, string> = {
  SinCompras: "Clientes registrados que nunca habían comprado.",
  Ocasional: "Clientes que compraron pocas veces y hacía tiempo no volvían.",
  Frecuente: "Buenos clientes que hacía tiempo no volvían.",
};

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
          seguimiento, quiénes usaron su cupón y qué porcentaje de descuento dejó más ganancia.
        </p>
      </header>

      <form
        noValidate
        className="flex flex-col gap-4 rounded-2xl border border-border p-5"
        onSubmit={(evento) => {
          evento.preventDefault();
          setAplicados(borrador);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <CampoFechaHora
            etiqueta="Desde"
            value={borrador.desde}
            error={error?.errores.desde?.[0]}
            onChange={(valor) => setBorrador({ ...borrador, desde: valor, ejecucionId: "" })}
          />
          <CampoFechaHora
            etiqueta="Hasta"
            value={borrador.hasta}
            error={error?.errores.hasta?.[0]}
            onChange={(valor) => setBorrador({ ...borrador, hasta: valor, ejecucionId: "" })}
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
          <EstadoError mensajes={error!.mensajes} alReintentar={() => void consulta.refetch()} />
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
          <Indicador etiqueta="Usaron el cupón" valor={String(resumen.usaronCupon)} />
          <Indicador etiqueta="Ventas con cupón" valor={formatearPrecio(resumen.ventasConCupon)} />
          <Indicador etiqueta="Descuento otorgado" valor={formatearPrecio(resumen.descuentoOtorgado)} />
        </dl>
      </section>

      {resumen.contactados > 0 && <Embudo efectividad={resumen} />}

      {reporte.porSegmento.length > 0 && (
        <section aria-labelledby="titulo-por-grupo" className="flex flex-col gap-3">
          <h2 id="titulo-por-grupo" className="font-serif text-2xl">
            Por grupo de clientes
          </h2>
          <ul className="grid gap-4 md:grid-cols-3">
            {reporte.porSegmento.map((grupo) => (
              <li key={grupo.segmento} className="flex flex-col gap-2 rounded-2xl border border-border p-5">
                <p className="font-serif text-xl">{grupo.etiqueta}</p>
                <p className="text-sm text-ink-soft">{DESCRIPCION_GRUPO[grupo.segmento]}</p>
                <p>
                  {grupo.efectividad.reactivados} de {grupo.efectividad.contactados} volvieron ·{" "}
                  <strong>{tasa(grupo.efectividad.tasaReactivacion)}</strong> ·{" "}
                  {formatearPrecio(grupo.efectividad.ventasAtribuidas)} en ventas
                </p>
                <p className="text-sm">
                  {grupo.efectividad.usaronCupon} usaron el cupón ·{" "}
                  {formatearPrecio(grupo.efectividad.descuentoOtorgado)} de descuento
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {reporte.cupones.length > 0 && (
        <ComparacionDeCupones grupos={reporte.cupones} minimo={reporte.minimoParaRecomendar} />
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
      <div className="h-64 w-full max-w-xl rounded-2xl border border-border p-3" aria-hidden="true">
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
        <p className="rounded-xl bg-muted px-4 py-3 text-sm text-ink-soft">
          En las ejecuciones elegidas ningún cliente cumplía las condiciones para recibir el correo.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-semibold">Cliente</th>
                <th className="px-4 py-3 font-semibold">Grupo</th>
                <th className="px-4 py-3 font-semibold">Contactado</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 font-semibold">Reactivación</th>
                <th className="px-4 py-3 text-right font-semibold">Compra de reactivación</th>
                <th className="px-4 py-3 font-semibold">Cupón</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {contactos.map((c) => (
                <tr key={`${c.cliente}-${c.fechaContacto}`}>
                  <td className="px-4 py-3 font-semibold">{c.cliente}</td>
                  <td className="px-4 py-3">{c.segmentoEtiqueta}</td>
                  <td className="px-4 py-3">{formatearMomento(c.fechaContacto)}</td>
                  <td className="px-4 py-3">
                    <Insignia tono={TONO_ESTADO[c.estado] ?? "apagado"}>{c.estadoEtiqueta}</Insignia>
                  </td>
                  <td className="px-4 py-3">{formatearMomento(c.fechaReactivacion)}</td>
                  <td className="px-4 py-3 text-right">
                    {c.montoReactivacion === null ? "—" : formatearPrecio(c.montoReactivacion)}
                  </td>
                  <td className="px-4 py-3">
                    {c.cupon ? (
                      <>
                        <span className="font-mono">{c.cupon.codigo}</span> ({porcentaje(c.cupon.porcentaje)})
                        <br />
                        <span className="text-ink-soft">
                          {c.cupon.numeroVenta
                            ? `Usado en la venta N° ${c.cupon.numeroVenta} (−${formatearPrecio(c.cupon.descuento ?? 0)})`
                            : "Sin usar"}
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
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

/**
 * Los porcentajes del cupón de cada grupo, comparados por la ganancia que dejó cada uno por cliente
 * contactado. La recomendación la calcula el servidor; el Administrador decide si la usa.
 */
function ComparacionDeCupones({ grupos, minimo }: { grupos: ComparacionDeGrupo[]; minimo: number }) {
  const usar = useUsarPorcentajeRecomendado();
  const [porUsar, setPorUsar] = useState<{ grupo: ComparacionDeGrupo; porcentaje: number } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  return (
    <section aria-labelledby="titulo-cupones" className="flex flex-col gap-3">
      <h2 id="titulo-cupones" className="font-serif text-2xl">
        ¿Qué descuento conviene?
      </h2>
      <p className="text-sm text-ink-soft">
        En cada grupo, la campaña reparte dos porcentajes: el principal y uno de prueba. Acá se compara cuánta
        ganancia dejó cada uno por cliente contactado (lo vendido con el cupón menos su costo, dividido por los
        contactados). Para recomendar, cada porcentaje tiene que llegar a {minimo} clientes contactados.
      </p>
      {aviso && <Alerta tono="exito">{aviso}</Alerta>}
      {usar.isError && <Alerta tono="error" mensajes={comoErrorDeApi(usar.error).mensajes} />}
      {grupos.map((grupo) => (
        <div key={grupo.segmento} className="flex flex-col gap-3 rounded-2xl border border-border p-5">
          <p className="font-serif text-xl">{grupo.etiqueta}</p>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Porcentajes del cupón para {grupo.etiqueta.toLowerCase()}</caption>
              <thead className="bg-muted text-ink-soft">
                <tr>
                  <th className="px-4 py-3 font-semibold">Cupón</th>
                  <th className="px-4 py-3 text-right font-semibold">Contactados</th>
                  <th className="px-4 py-3 text-right font-semibold">Lo usaron</th>
                  <th className="px-4 py-3 text-right font-semibold">Ventas con cupón</th>
                  <th className="px-4 py-3 text-right font-semibold">Descuento</th>
                  <th className="px-4 py-3 text-right font-semibold">Ganancia</th>
                  <th className="px-4 py-3 text-right font-semibold">Ganancia por contactado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {grupo.porcentajes.map((p) => (
                  <tr key={p.porcentaje}>
                    <td className="px-4 py-3 font-semibold">
                      {porcentaje(p.porcentaje)}
                      {p.papel && <span className="font-normal text-ink-soft"> ({p.papel})</span>}
                    </td>
                    <td className="px-4 py-3 text-right">{p.contactados}</td>
                    <td className="px-4 py-3 text-right">
                      {p.usaronCupon} ({tasa(p.tasaUso)})
                    </td>
                    <td className="px-4 py-3 text-right">{formatearPrecio(p.ventasConCupon)}</td>
                    <td className="px-4 py-3 text-right">{formatearPrecio(p.descuentoOtorgado)}</td>
                    <td className="px-4 py-3 text-right">
                      {formatearPrecio(p.ganancia)}
                      {p.costoIncompleto && " *"}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {p.gananciaPorContactado === null ? "—" : formatearPrecio(p.gananciaPorContactado)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {grupo.porcentajes.some((p) => p.costoIncompleto) && (
            <p className="text-xs text-ink-soft">
              * Algún producto vendido no tenía costo calculado: la ganancia real puede ser menor.
            </p>
          )}
          {grupo.recomendacion ? (
            <div className="flex flex-col gap-2 rounded-xl bg-muted p-4">
              <p>
                <strong>Recomendación:</strong> {grupo.recomendacion.mensaje}
              </p>
              {grupo.recomendacion.cambiaElPrincipal && (
                <div>
                  <Boton
                    onClick={() => {
                      setAviso(null);
                      usar.reset();
                      setPorUsar({ grupo, porcentaje: grupo.recomendacion!.porcentaje });
                    }}
                  >
                    Usar el {porcentaje(grupo.recomendacion.porcentaje)} como principal
                  </Boton>
                </div>
              )}
            </div>
          ) : (
            grupo.aviso && <p className="text-sm text-ink-soft">{grupo.aviso}</p>
          )}
        </div>
      ))}

      <ConfirmarAccion
        abierto={porUsar !== null}
        titulo="¿Cambiar el porcentaje principal?"
        textoConfirmar="Sí, usarlo como principal"
        cargando={usar.isPending}
        alConfirmar={() =>
          porUsar &&
          usar.mutate(
            { segmento: porUsar.grupo.segmento, porcentaje: porUsar.porcentaje },
            {
              onSuccess: () => {
                setAviso(
                  `Listo: desde la próxima ejecución, el cupón principal para ${porUsar.grupo.etiqueta.toLowerCase()} es del ${porcentaje(porUsar.porcentaje)}.`,
                );
                setPorUsar(null);
              },
              onError: () => setPorUsar(null),
            },
          )
        }
        alCancelar={() => setPorUsar(null)}
      >
        {porUsar && (
          <p>
            Desde la próxima ejecución, la mayoría de los clientes del grupo{" "}
            {porUsar.grupo.etiqueta.toLowerCase()} van a recibir el {porcentaje(porUsar.porcentaje)}, y el
            porcentaje que hoy es principal pasa a ser el de prueba. Los cupones ya enviados no cambian.
          </p>
        )}
      </ConfirmarAccion>
    </section>
  );
}
