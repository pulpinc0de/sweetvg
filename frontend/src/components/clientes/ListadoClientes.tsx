"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { Paginador } from "@/components/ui/Paginador";
import { LIMITE_POR_PAGINA, useClientes } from "@/hooks/useClientes";
import { comoErrorDeApi } from "@/lib/errores";
import { comoTexto } from "@/lib/formularios";
import type { ClienteResumen, EstadoCliente, FiltrosClientes } from "@/types/clientes";

const ESPERA_AL_ESCRIBIR_MS = 300;

const ENLACE_NUEVO =
  "inline-flex min-h-11 items-center justify-center rounded-4xl bg-terracotta px-5 py-2 text-sm font-semibold text-white hover:bg-terracotta-dark";

export function BotonNuevoCliente() {
  return (
    <Link href="/panel/clientes/nuevo" className={ENLACE_NUEVO}>
      Registrar cliente nuevo
    </Link>
  );
}

/** La pantalla de clientes: búsqueda con su encabezado. */
export function ListadoClientes() {
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-serif text-3xl">Clientes</h1>
          <p className="text-ink-soft">Buscá un cliente para ver su ficha y su historial.</p>
        </div>
        <BotonNuevoCliente />
      </header>
      <BuscadorDeClientes />
    </section>
  );
}

interface PropsBuscador {
  /** Si se indica, cada fila tiene un botón para elegir al cliente en lugar de abrir su ficha. */
  alElegir?: (cliente: ClienteResumen) => void;
  /** Qué ofrecer cuando no se encuentra a nadie (por defecto, registrar un cliente nuevo). */
  accionSinResultados?: ReactNode;
}

/** Búsqueda en tiempo real por nombre, teléfono o correo, con filtro por estado y paginación. */
export function BuscadorDeClientes({ alElegir, accionSinResultados }: PropsBuscador) {
  const [escrito, setEscrito] = useState("");
  const [filtros, setFiltros] = useState<FiltrosClientes>({
    busqueda: "",
    // Para elegir a quién se le toma un pedido solo sirven los activos.
    estado: alElegir ? "Activo" : "",
    pagina: 1,
  });

  // La búsqueda se envía al servidor cuando se deja de escribir un instante.
  useEffect(() => {
    const espera = setTimeout(() => {
      setFiltros((actuales) =>
        actuales.busqueda === escrito ? actuales : { ...actuales, busqueda: escrito, pagina: 1 },
      );
    }, ESPERA_AL_ESCRIBIR_MS);
    return () => clearTimeout(espera);
  }, [escrito]);

  const consulta = useClientes(filtros);
  const hayFiltros = filtros.busqueda.trim() !== "" || (!alElegir && filtros.estado !== "");

  return (
    <div className="flex flex-col gap-4">
      <div className={`grid gap-4 ${alElegir ? "" : "md:grid-cols-[1fr_14rem]"}`}>
        <CampoTexto
          etiqueta="Buscar por nombre, teléfono o correo"
          type="search"
          value={escrito}
          onChange={(evento) => setEscrito(evento.target.value)}
          placeholder="Por ejemplo: Rocío o 3751"
        />
        {!alElegir && (
          <CampoSeleccion
            etiqueta="Estado"
            value={filtros.estado}
            onChange={(evento) =>
              setFiltros({ ...filtros, estado: evento.target.value as "" | EstadoCliente, pagina: 1 })
            }
          >
            <option value="">Todos</option>
            <option value="Activo">Activos</option>
            <option value="Inactivo">Dados de baja</option>
          </CampoSeleccion>
        )}
      </div>
      <Resultados
        consulta={consulta}
        hayFiltros={hayFiltros}
        filtros={filtros}
        alElegir={alElegir}
        accionSinResultados={accionSinResultados ?? <BotonNuevoCliente />}
        alCambiarPagina={(pagina) => setFiltros({ ...filtros, pagina })}
      />
    </div>
  );
}

function Resultados({
  consulta,
  hayFiltros,
  filtros,
  alElegir,
  accionSinResultados,
  alCambiarPagina,
}: {
  consulta: ReturnType<typeof useClientes>;
  hayFiltros: boolean;
  filtros: FiltrosClientes;
  alElegir?: (cliente: ClienteResumen) => void;
  accionSinResultados: ReactNode;
  alCambiarPagina: (pagina: number) => void;
}) {
  if (consulta.isPending) return <Cargando texto="Buscando clientes…" />;

  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <EstadoError
        mensajes={error.mensajes}
        alReintentar={error.status === 403 ? undefined : () => void consulta.refetch()}
      />
    );
  }

  const { items, total, pagina, limite } = consulta.data;
  if (items.length === 0) {
    return hayFiltros ? (
      <EstadoVacio
        titulo="No se encontraron clientes"
        texto="Ningún cliente coincide con la búsqueda. Revisá lo que escribiste o registralo como cliente nuevo."
        accion={accionSinResultados}
      />
    ) : (
      <EstadoVacio
        titulo="Todavía no hay clientes"
        texto="Registrá el primer cliente para empezar."
        accion={accionSinResultados}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4" aria-busy={consulta.isFetching}>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Clientes encontrados</caption>
          <thead className="bg-muted text-ink-soft">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Nombre
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Teléfono
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Correo
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                {alElegir ? <span className="sr-only">Acción</span> : "Estado"}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((cliente) => (
              <tr key={cliente.id} className="hover:bg-secondary">
                <td className="px-4 py-3">
                  {alElegir ? (
                    <span className="font-semibold">
                      {cliente.apellido}, {cliente.nombre}
                    </span>
                  ) : (
                    <Link
                      href={`/panel/clientes/${cliente.id}`}
                      className="font-semibold text-terracotta-text hover:underline"
                    >
                      {cliente.apellido}, {cliente.nombre}
                    </Link>
                  )}
                </td>
                <td className="px-4 py-3">{comoTexto(cliente.telefono)}</td>
                <td className="px-4 py-3">{comoTexto(cliente.email)}</td>
                <td className="px-4 py-3">
                  {alElegir ? (
                    <Boton variante="secundario" onClick={() => alElegir(cliente)}>
                      Elegir
                    </Boton>
                  ) : (
                    <Insignia tono={cliente.estado === "Activo" ? "ok" : "apagado"}>
                      {cliente.estado === "Activo" ? "Activo" : "Dado de baja"}
                    </Insignia>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginador
        pagina={pagina}
        limite={limite || LIMITE_POR_PAGINA}
        total={total}
        deshabilitado={consulta.isFetching && filtros.pagina !== pagina}
        alCambiar={alCambiarPagina}
      />
    </div>
  );
}
