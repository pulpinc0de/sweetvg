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

const SECCIONES: { estado: EstadoDeLaAgenda; titulo: string; vacio: string }[] = [
  { estado: "Senado", titulo: "Por empezar", vacio: "No hay pedidos esperando para empezar." },
  { estado: "EnProduccion", titulo: "En producción", vacio: "No hay pedidos en preparación." },
  { estado: "ListoParaEntrega", titulo: "Listos para entregar", vacio: "No hay pedidos esperando el retiro." },
];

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
            <section key={seccion.estado} aria-labelledby={`seccion-${seccion.estado}`} className="flex flex-col gap-3">
              <h2 id={`seccion-${seccion.estado}`} className="font-serif text-2xl">
                {seccion.titulo} <span className="text-base text-ink-soft">({delEstado.length})</span>
              </h2>
              {delEstado.length === 0 ? (
                <p className="text-sm text-ink-soft">{seccion.vacio}</p>
              ) : (
                <ul className="grid gap-3 md:grid-cols-2">
                  {delEstado.map((orden) => (
                    <Tarjeta key={orden.ordenId} orden={orden} esAdministrador={esAdministrador} alAvanzar={setAviso} />
                  ))}
                </ul>
              )}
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

function Tarjeta({
  orden,
  esAdministrador,
  alAvanzar,
}: {
  orden: OrdenDeLaAgenda;
  esAdministrador: boolean;
  alAvanzar: (mensaje: string) => void;
}) {
  const [ajustando, setAjustando] = useState(false);
  return (
    <li
      className={`flex flex-col gap-2 rounded-2xl border p-4 ${orden.enRiesgo ? "border-error" : "border-border"} ${
        orden.estado === "EnProduccion" ? "bg-muted" : "bg-card"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/panel/pedidos/${orden.pedidoId}`} className="font-semibold text-terracotta-text hover:underline">
          Pedido N° {orden.numero}
        </Link>
        {orden.enRiesgo && <Insignia tono="aviso">Atrasado</Insignia>}
      </div>
      <p>
        {orden.cliente} · <Telefono numero={orden.telefono} />
      </p>
      <p className="text-sm">
        {orden.tipoPedidoEtiqueta}
        {orden.descripcion && <span className="text-ink-soft"> · {orden.descripcion}</span>}
      </p>
      <dl className="grid grid-cols-2 gap-1 text-sm">
        <dt className="text-ink-soft">Empezar el</dt>
        <dd>{formatearFecha(orden.fechaInicioSugerida)}</dd>
        <dt className="text-ink-soft">Retiro</dt>
        <dd>{formatearMomento(orden.fechaRetiro)} hs</dd>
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
        {orden.estado === "ListoParaEntrega" && orden.saldoPendiente > 0 && (
          <>
            <dt className="text-ink-soft">Saldo a cobrar</dt>
            <dd className="font-semibold">{formatearPrecio(orden.saldoPendiente)}</dd>
          </>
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
