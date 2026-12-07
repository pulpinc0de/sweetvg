"use client";

import { useState } from "react";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { CampoFechaHora } from "@/components/ui/CampoFechaHora";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Paginador } from "@/components/ui/Paginador";
import { useAuditoria, useDetalleAuditoria, useOpcionesAuditoria } from "@/hooks/useAuditoria";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha, formatearMomento } from "@/lib/formatos";
import type { DetalleDeAccion, FiltrosAuditoria, Opcion } from "@/types/auditoria";

const SIN_FILTROS: FiltrosAuditoria = {
  desde: "",
  hasta: "",
  usuarioId: "",
  tipo: "",
  entidad: "",
  registro: "",
  pagina: 1,
};

/** El identificador es largo: en la lista alcanza con el comienzo. */
const registroCorto = (registro: string | null) => (registro ? `${registro.slice(0, 8)}…` : "—");

/** Consultar Auditoría: quién hizo qué, sobre qué dato, cuándo y qué cambió. Solo lectura. */
export function ConsultaAuditoria() {
  const [borrador, setBorrador] = useState<FiltrosAuditoria>(SIN_FILTROS);
  const [aplicados, setAplicados] = useState<FiltrosAuditoria>(SIN_FILTROS);
  const [abierta, setAbierta] = useState<string | null>(null);
  const consulta = useAuditoria(aplicados);
  const opciones = useOpcionesAuditoria();
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;
  const hayErrorDeCampo = Boolean(error && Object.keys(error.errores).length > 0);
  const hayFiltros = Object.entries(aplicados).some(([clave, valor]) => clave !== "pagina" && valor !== "");

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Auditoría</h1>
        <p className="text-ink-soft">
          El registro de lo que se hizo en el sistema: quién, cuándo, sobre qué dato y qué cambió. No se puede
          modificar ni borrar.
        </p>
      </header>

      <form
        noValidate
        className="flex flex-col gap-4 rounded-2xl border border-border p-5"
        onSubmit={(evento) => {
          evento.preventDefault();
          setAplicados({ ...borrador, pagina: 1 });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <CampoFechaHora
            etiqueta="Desde"
            ayuda="Sin fechas: los últimos 30 días."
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
          <Seleccion
            etiqueta="Usuario"
            valor={borrador.usuarioId}
            opciones={opciones.data?.usuarios}
            error={error?.errores.usuarioId?.[0]}
            alCambiar={(usuarioId) => setBorrador({ ...borrador, usuarioId })}
          />
          <Seleccion
            etiqueta="Tipo de acción"
            valor={borrador.tipo}
            opciones={opciones.data?.tipos}
            error={error?.errores.tipo?.[0]}
            alCambiar={(tipo) => setBorrador({ ...borrador, tipo })}
          />
          <Seleccion
            etiqueta="Entidad"
            valor={borrador.entidad}
            opciones={opciones.data?.entidades}
            error={error?.errores.entidad?.[0]}
            alCambiar={(entidad) => setBorrador({ ...borrador, entidad })}
          />
          <CampoTexto
            etiqueta="Número de registro"
            ayuda="El identificador del dato, o su comienzo."
            value={borrador.registro}
            error={error?.errores.registro?.[0]}
            onChange={(e) => setBorrador({ ...borrador, registro: e.target.value })}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" cargando={consulta.isFetching}>
            Buscar
          </Boton>
          {hayFiltros && (
            <Boton
              variante="secundario"
              onClick={() => {
                setBorrador(SIN_FILTROS);
                setAplicados(SIN_FILTROS);
              }}
            >
              Quitar filtros
            </Boton>
          )}
        </div>
      </form>

      {consulta.isPending ? (
        <Cargando texto="Buscando las acciones…" />
      ) : consulta.isError ? (
        // Los errores de un filtro ya se muestran junto a su campo.
        hayErrorDeCampo ? null : (
          <EstadoError mensajes={error!.mensajes} alReintentar={() => void consulta.refetch()} />
        )
      ) : consulta.data.items.length === 0 ? (
        <EstadoVacio
          titulo={
            hayFiltros ? "No se encontraron acciones con esos criterios." : "No hay acciones registradas."
          }
          texto={`Período: ${formatearFecha(consulta.data.filtros.desde)} al ${formatearFecha(consulta.data.filtros.hasta)}.`}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink-soft">
            Período: {formatearFecha(consulta.data.filtros.desde)} al{" "}
            {formatearFecha(consulta.data.filtros.hasta)}
          </p>
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted text-ink-soft">
                <tr>
                  <th className="px-4 py-3 font-semibold">Fecha y hora</th>
                  <th className="px-4 py-3 font-semibold">Usuario</th>
                  <th className="px-4 py-3 font-semibold">Acción</th>
                  <th className="px-4 py-3 font-semibold">Entidad</th>
                  <th className="px-4 py-3 font-semibold">Registro</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">Detalle</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {consulta.data.items.map((accion) => (
                  <tr key={accion.id} className="hover:bg-secondary">
                    <td className="px-4 py-3 whitespace-nowrap">{formatearMomento(accion.fechaHora)}</td>
                    <td className="px-4 py-3">{accion.usuario}</td>
                    <td className="px-4 py-3">{accion.tipoEtiqueta}</td>
                    <td className="px-4 py-3">{accion.entidadEtiqueta}</td>
                    <td className="px-4 py-3 font-mono text-xs" title={accion.registro ?? undefined}>
                      {registroCorto(accion.registro)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Boton
                        variante="texto"
                        aria-label={`Ver el detalle de la acción del ${formatearMomento(accion.fechaHora)}`}
                        onClick={() => setAbierta(accion.id)}
                      >
                        Ver detalle
                      </Boton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginador
            pagina={consulta.data.pagina}
            limite={consulta.data.limite}
            total={consulta.data.total}
            deshabilitado={consulta.isFetching}
            alCambiar={(pagina) => setAplicados({ ...aplicados, pagina })}
          />
        </div>
      )}

      <DetalleDeLaAccion id={abierta} alCerrar={() => setAbierta(null)} />
    </div>
  );
}

function Seleccion({
  etiqueta,
  valor,
  opciones,
  error,
  alCambiar,
}: {
  etiqueta: string;
  valor: string;
  opciones?: Opcion[];
  error?: string;
  alCambiar: (valor: string) => void;
}) {
  return (
    <CampoSeleccion
      etiqueta={etiqueta}
      value={valor}
      error={error}
      disabled={!opciones}
      onChange={(e) => alCambiar(e.target.value)}
    >
      <option value="">Todos</option>
      {opciones?.map((opcion) => (
        <option key={opcion.valor} value={opcion.valor}>
          {opcion.etiqueta}
        </option>
      ))}
    </CampoSeleccion>
  );
}

function DetalleDeLaAccion({ id, alCerrar }: { id: string | null; alCerrar: () => void }) {
  const consulta = useDetalleAuditoria(id);
  return (
    <Dialogo abierto={id !== null} titulo="Detalle de la acción" alCerrar={alCerrar}>
      {consulta.isPending ? (
        <Cargando texto="Buscando la acción…" />
      ) : consulta.isError ? (
        <EstadoError
          mensajes={comoErrorDeApi(consulta.error).mensajes}
          alReintentar={() => void consulta.refetch()}
        />
      ) : (
        <ContenidoDelDetalle accion={consulta.data} />
      )}
      <Boton variante="secundario" onClick={alCerrar}>
        Cerrar
      </Boton>
    </Dialogo>
  );
}

function ContenidoDelDetalle({ accion }: { accion: DetalleDeAccion }) {
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-ink-soft">Fecha y hora</dt>
        <dd>{formatearMomento(accion.fechaHora)}</dd>
        <dt className="text-ink-soft">Usuario</dt>
        <dd>{accion.usuario}</dd>
        <dt className="text-ink-soft">Acción</dt>
        <dd>{accion.tipoEtiqueta}</dd>
        <dt className="text-ink-soft">Entidad</dt>
        <dd>{accion.entidadEtiqueta}</dd>
        <dt className="text-ink-soft">Registro</dt>
        <dd className="font-mono text-xs break-all">{accion.registro ?? "—"}</dd>
        <dt className="text-ink-soft">Dirección IP</dt>
        <dd>{accion.direccionIP ?? "No registrada"}</dd>
      </dl>
      {accion.detalle.length === 0 ? (
        <p className="rounded-xl bg-muted px-4 py-3 text-sm text-ink-soft">Esta acción no cambió datos.</p>
      ) : (
        <div className="max-h-80 overflow-auto rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-muted text-ink-soft">
              <tr>
                <th className="px-3 py-2 font-semibold">Campo</th>
                <th className="px-3 py-2 font-semibold">Valor anterior</th>
                <th className="px-3 py-2 font-semibold">Valor nuevo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {accion.detalle.map((campo) => (
                <tr key={campo.campo}>
                  <td className="px-3 py-2 font-semibold">{campo.campo}</td>
                  {campo.protegido ? (
                    <td colSpan={2} className="px-3 py-2 text-ink-soft italic">
                      Cambió (dato protegido)
                    </td>
                  ) : (
                    <>
                      <td className="px-3 py-2 break-all">{campo.valorAnterior ?? "—"}</td>
                      <td className="px-3 py-2 break-all">{campo.valorNuevo ?? "—"}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
