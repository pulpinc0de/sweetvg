"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoTexto } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useAgendaDeProduccion, useAjustarOrden } from "@/hooks/usePedidos";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha, formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { EstadoDeLaAgenda, OrdenDeLaAgenda } from "@/types/pedidos";
import { BotonAvanzar } from "./BotonAvanzar";
import { Telefono } from "./compartido";

// Cada etapa tiene su color en la línea de tiempo: el del punto y el del tramo que baja.
const SECCIONES: { estado: EstadoDeLaAgenda; titulo: string; vacio: string; punto: string; tramo: string }[] = [
  {
    estado: "Senado",
    titulo: "Por empezar",
    vacio: "No hay pedidos esperando para empezar.",
    punto: "bg-terracotta",
    tramo: "from-terracotta",
  },
  {
    estado: "EnProduccion",
    titulo: "En producción",
    vacio: "No hay pedidos en preparación.",
    punto: "bg-oliva",
    tramo: "from-oliva",
  },
  {
    estado: "ListoParaEntrega",
    titulo: "Listos para entregar",
    vacio: "No hay pedidos esperando el retiro.",
    punto: "bg-bosque",
    tramo: "from-bosque",
  },
];

/** Las franjas rayadas que enmarcan cada línea de tiempo. */
const FRANJA =
  "w-3 shrink-0 border-x border-border bg-[repeating-linear-gradient(315deg,var(--color-rosado)_0,var(--color-rosado)_1px,transparent_1px,transparent_7px)] md:w-6";

/**
 * Consultar Agenda de Producción: la vista de la cocina. Las órdenes en curso por etapa, del día
 * en que conviene empezar al más lejano, con la carga de las semanas y los días sin atención.
 */
export function AgendaDeProduccion() {
  const consulta = useAgendaDeProduccion();
  const esAdministrador = useSesion().data?.rol === "Administrador";
  const [aviso, setAviso] = useState<string | null>(null);

  let contenido;
  if (consulta.isPending) {
    contenido = <Cargando texto="Cargando la agenda de producción…" />;
  } else if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    contenido = (
      <EstadoError
        mensajes={error.mensajes}
        alReintentar={error.status === 403 ? undefined : () => void consulta.refetch()}
      />
    );
  } else if (consulta.data.ordenes.length === 0) {
    contenido = (
      <EstadoVacio titulo="No hay pedidos en producción" texto="Cuando se acredite la seña de un pedido, aparece acá." />
    );
  } else {
    const { ordenes, semanas, periodosNoLaborables } = consulta.data;
    const atrasadas = ordenes.filter((o) => o.enRiesgo).length;
    contenido = (
      <div className="flex flex-col gap-6" aria-busy={consulta.isFetching}>
        {atrasadas > 0 && (
          <Alerta tono="error">
            {atrasadas === 1
              ? "Hay 1 pedido que ya tendría que haber empezado."
              : `Hay ${atrasadas} pedidos que ya tendrían que haber empezado.`}
          </Alerta>
        )}
        <CargaSemanal semanas={semanas} />
        {periodosNoLaborables.length > 0 && (
          <Alerta tono="info">
            Días sin atención:{" "}
            {periodosNoLaborables
              .map((p) => `${formatearFecha(p.fechaDesde)} al ${formatearFecha(p.fechaHasta)} (${p.motivo})`)
              .join(" · ")}
          </Alerta>
        )}
        {SECCIONES.map((seccion) => {
          const delEstado = ordenes.filter((o) => o.estado === seccion.estado);
          return (
            <section
              key={seccion.estado}
              aria-labelledby={`seccion-${seccion.estado}`}
              className="flex overflow-hidden rounded-lg border border-border bg-card shadow-sm"
            >
              <span aria-hidden="true" className={FRANJA} />
              <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-8">
                <h2 id={`seccion-${seccion.estado}`} className="font-serif text-2xl">
                  {seccion.titulo} <span className="text-base text-ink-soft">({delEstado.length})</span>
                </h2>
                {delEstado.length === 0 ? (
                  <p className="text-sm text-ink-soft">{seccion.vacio}</p>
                ) : (
                  <ol className="flex flex-col gap-8">
                    {delEstado.map((orden, i) => (
                      <Hito
                        key={orden.ordenId}
                        orden={orden}
                        punto={seccion.punto}
                        tramo={i === delEstado.length - 1 ? null : seccion.tramo}
                        esAdministrador={esAdministrador}
                        alAvanzar={setAviso}
                      />
                    ))}
                  </ol>
                )}
              </div>
              <span aria-hidden="true" className={FRANJA} />
            </section>
          );
        })}
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Agenda de producción</h1>
        <p className="text-ink-soft">Qué preparar y cuándo empezar, para llegar a tiempo a cada retiro.</p>
      </header>
      {aviso && <Alerta tono="exito">{aviso}</Alerta>}
      {contenido}
    </section>
  );
}

function CargaSemanal({ semanas }: { semanas: { desde: string; hasta: string; pedidos: number; capacidadMaxima: number; alerta: boolean }[] }) {
  if (semanas.length === 0) return null;
  return (
    <section aria-labelledby="titulo-carga" className="flex flex-col gap-2">
      <h2 id="titulo-carga" className="font-semibold">
        Pedidos por semana de retiro
      </h2>
      <ul className="flex flex-wrap gap-2">
        {semanas.map((semana) => (
          <li
            key={semana.desde}
            className={`rounded-xl border px-3 py-2 text-sm ${semana.alerta ? "border-amber-text bg-butter" : "border-border bg-muted"}`}
          >
            {formatearFecha(semana.desde)} al {formatearFecha(semana.hasta)}:{" "}
            <span className="font-semibold">
              {semana.pedidos} de {semana.capacidadMaxima}
            </span>
            {semana.alerta && <span className="block text-amber-text">Semana casi completa</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Un pedido en la línea de tiempo de su etapa. */
function Hito({
  orden,
  punto,
  tramo,
  esAdministrador,
  alAvanzar,
}: {
  orden: OrdenDeLaAgenda;
  punto: string;
  /** El color del tramo que une con el pedido de abajo; el último no tiene. */
  tramo: string | null;
  esAdministrador: boolean;
  alAvanzar: (mensaje: string) => void;
}) {
  const [ajustando, setAjustando] = useState(false);
  return (
    <li className="group relative flex gap-4 md:gap-6">
      {tramo && (
        <span
          aria-hidden="true"
          className={`absolute top-7 -bottom-9 left-3 w-0.5 -translate-x-1/2 bg-linear-to-b to-beige ${tramo}`}
        />
      )}
      <span
        aria-hidden="true"
        className={`relative mt-1 flex size-6 shrink-0 items-center justify-center rounded-full shadow-md transition-transform duration-300 motion-safe:group-hover:scale-125 ${
          orden.enRiesgo ? "bg-error" : punto
        }`}
      >
        <span className="size-2.5 rounded-full bg-card" />
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-2 transition-transform duration-300 motion-safe:group-hover:translate-x-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-lg">
            <Link href={`/panel/pedidos/${orden.pedidoId}`} className="text-terracotta-text hover:underline">
              Pedido N° {orden.numero}
            </Link>
          </h3>
          <span className="rounded-full bg-rosado-claro px-3 py-0.5 text-sm font-semibold">
            Empezar el {formatearFecha(orden.fechaInicioSugerida)}
          </span>
          {orden.enRiesgo && <Insignia tono="aviso">Atrasado</Insignia>}
        </div>
        <p className="font-semibold">
          {orden.cliente} · <Telefono numero={orden.telefono} />
        </p>
        <p className="rounded-lg bg-muted p-3 text-sm transition-colors duration-300 group-hover:bg-secondary">
          {orden.tipoPedidoEtiqueta}
          {orden.descripcion && <span className="text-ink-soft"> · {orden.descripcion}</span>}
        </p>
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div>
            <dt className="text-ink-soft">Retiro</dt>
            <dd>{formatearMomento(orden.fechaRetiro)} hs</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Días de trabajo</dt>
            <dd>
              {orden.diasDeTrabajo}
              {orden.ajusteManual !== 0 && (
                <span className="text-ink-soft">
                  {" "}
                  (ajustado {orden.ajusteManual > 0 ? "+" : ""}
                  {orden.ajusteManual})
                </span>
              )}
            </dd>
          </div>
          {orden.estado === "ListoParaEntrega" && orden.saldoPendiente > 0 && (
            <div>
              <dt className="text-ink-soft">Saldo a cobrar</dt>
              <dd className="font-semibold">{formatearPrecio(orden.saldoPendiente)}</dd>
            </div>
          )}
        </dl>
        <div className="flex flex-wrap gap-2">
          <BotonAvanzar
            pedido={{
              id: orden.pedidoId,
              numero: orden.numero,
              estado: orden.estado,
              siguienteEstado: orden.siguienteEstado,
              saldoPendiente: orden.saldoPendiente,
            }}
            alAvanzar={alAvanzar}
          />
          {/* Mostrar el ajuste solo al Administrador es comodidad: el servidor decide el permiso. */}
          {esAdministrador && orden.ajustable && (
            <Boton variante="secundario" onClick={() => setAjustando(true)}>
              Ajustar días
            </Boton>
          )}
        </div>
        {ajustando && <DialogoAjuste orden={orden} alCerrar={() => setAjustando(false)} />}
      </div>
    </li>
  );
}

function DialogoAjuste({ orden, alCerrar }: { orden: OrdenDeLaAgenda; alCerrar: () => void }) {
  const ajustar = useAjustarOrden(orden.ordenId);
  const [valor, setValor] = useState(String(orden.ajusteManual));
  const error = ajustar.error ? comoErrorDeApi(ajustar.error) : null;

  function guardar(e: FormEvent) {
    e.preventDefault();
    ajustar.mutate(Number(valor.trim().replace(",", ".")), { onSuccess: alCerrar });
  }

  return (
    <Dialogo abierto titulo={`Ajustar los días del pedido N° ${orden.numero}`} alCerrar={alCerrar} bloqueado={ajustar.isPending}>
      <form onSubmit={guardar} noValidate className="flex flex-col gap-4">
        <p className="text-sm">
          El tiempo calculado es de {orden.tiempoEstimadoDias} {orden.tiempoEstimadoDias === 1 ? "día" : "días"}. Sumá
          días (por ejemplo, 2) o restalos (por ejemplo, -1). Se vuelve a calcular el día para empezar.
        </p>
        <CampoTexto
          etiqueta="Días de ajuste"
          inputMode="numeric"
          value={valor}
          disabled={ajustar.isPending}
          error={error?.errores.ajusteManual?.[0]}
          onChange={(e) => {
            ajustar.reset();
            setValor(e.target.value);
          }}
        />
        <Alerta tono="error" mensajes={error?.erroresGenerales ?? []} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={alCerrar} disabled={ajustar.isPending}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={ajustar.isPending}>
            Guardar ajuste
          </Boton>
        </div>
      </form>
    </Dialogo>
  );
}
