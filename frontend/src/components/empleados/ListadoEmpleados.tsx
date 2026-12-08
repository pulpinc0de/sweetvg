"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { Paginador } from "@/components/ui/Paginador";
import { LIMITE_POR_PAGINA, useEmpleados } from "@/hooks/useEmpleados";
import { comoErrorDeApi } from "@/lib/errores";
import { comoTexto } from "@/lib/formularios";
import type { EstadoEmpleado, FiltrosEmpleados } from "@/types/empleados";

const ESPERA_AL_ESCRIBIR_MS = 300;

const ENLACE_NUEVO =
  "inline-flex min-h-11 items-center justify-center rounded-4xl bg-terracotta px-5 py-2 text-sm font-semibold text-white hover:bg-terracotta-dark";

export function BotonNuevoEmpleado() {
  return (
    <Link href="/panel/empleados/nuevo" className={ENLACE_NUEVO}>
      Nuevo empleado
    </Link>
  );
}

/** Listado de las cuentas del panel, con búsqueda en tiempo real, filtro por estado y paginación. */
export function ListadoEmpleados() {
  const [escrito, setEscrito] = useState("");
  const [filtros, setFiltros] = useState<FiltrosEmpleados>({
    busqueda: "",
    estado: "",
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

  const consulta = useEmpleados(filtros);
  const hayFiltros = filtros.busqueda.trim() !== "" || filtros.estado !== "";

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-serif text-3xl">Usuarios</h1>
          <p className="text-ink-soft">Cuentas del personal que usa el panel interno.</p>
        </div>
        <BotonNuevoEmpleado />
      </header>

      <div className="grid gap-4 md:grid-cols-[1fr_14rem]">
        <CampoTexto
          etiqueta="Buscar por nombre, apellido o correo"
          type="search"
          value={escrito}
          onChange={(evento) => setEscrito(evento.target.value)}
          placeholder="Por ejemplo: Ana"
        />
        <CampoSeleccion
          etiqueta="Estado"
          value={filtros.estado}
          onChange={(evento) =>
            setFiltros({
              ...filtros,
              estado: evento.target.value as "" | EstadoEmpleado,
              pagina: 1,
            })
          }
        >
          <option value="">Todos</option>
          <option value="Activo">Activos</option>
          <option value="Inactivo">Desactivados</option>
        </CampoSeleccion>
      </div>

      <Resultados consulta={consulta} hayFiltros={hayFiltros} filtros={filtros} alCambiarPagina={(pagina) => setFiltros({ ...filtros, pagina })} />
    </section>
  );
}

function Resultados({
  consulta,
  hayFiltros,
  filtros,
  alCambiarPagina,
}: {
  consulta: ReturnType<typeof useEmpleados>;
  hayFiltros: boolean;
  filtros: FiltrosEmpleados;
  alCambiarPagina: (pagina: number) => void;
}) {
  if (consulta.isPending) return <Cargando texto="Cargando usuarios…" />;

  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <EstadoError
        mensajes={error.mensajes}
        // Un problema de permisos no se arregla reintentando.
        alReintentar={error.status === 403 ? undefined : () => void consulta.refetch()}
      />
    );
  }

  const { items, total, pagina, limite } = consulta.data;
  if (items.length === 0) {
    return hayFiltros ? (
      <EstadoVacio
        titulo="No se encontraron usuarios"
        texto="Ningún usuario coincide con la búsqueda. Probá con otro nombre o correo, o quitá el filtro."
      />
    ) : (
      <EstadoVacio
        titulo="Todavía no hay usuarios"
        texto="Cargá la primera cuenta del personal para empezar."
        accion={<BotonNuevoEmpleado />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4" aria-busy={consulta.isFetching}>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Usuarios del panel interno</caption>
          <thead className="bg-muted text-ink-soft">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Nombre
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Correo
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Rol
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Estado
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((empleado) => (
              <tr key={empleado.id} className="hover:bg-secondary">
                <td className="px-4 py-3">
                  <Link
                    href={`/panel/empleados/${empleado.id}`}
                    className="font-semibold text-terracotta-text hover:underline"
                  >
                    {empleado.apellido}, {empleado.nombre}
                  </Link>
                </td>
                <td className="px-4 py-3">{comoTexto(empleado.email)}</td>
                <td className="px-4 py-3">{empleado.rol}</td>
                <td className="px-4 py-3">
                  <Insignia tono={empleado.estado === "Activo" ? "ok" : "apagado"}>
                    {empleado.estado === "Activo" ? "Activo" : "Desactivado"}
                  </Insignia>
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
