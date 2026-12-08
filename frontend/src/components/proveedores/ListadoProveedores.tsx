"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { Paginador } from "@/components/ui/Paginador";
import { LIMITE_POR_PAGINA, useProveedores } from "@/hooks/useProveedores";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { comoTexto } from "@/lib/formularios";
import type { EstadoRegistro, FiltrosProveedores } from "@/types/inventario";

const ESPERA_AL_ESCRIBIR_MS = 300;

export const ENLACE_PRINCIPAL =
  "inline-flex min-h-11 items-center justify-center rounded-4xl bg-terracotta px-5 py-2 text-sm font-semibold text-white hover:bg-terracotta-dark";

function BotonNuevoProveedor() {
  // Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos.
  const esAdministrador = useSesion().data?.rol === "Administrador";
  if (!esAdministrador) return null;
  return (
    <Link href="/panel/proveedores/nuevo" className={ENLACE_PRINCIPAL}>
      Registrar proveedor
    </Link>
  );
}

/** La pantalla de proveedores: búsqueda por nombre, filtro por estado y paginación. */
export function ListadoProveedores() {
  const [escrito, setEscrito] = useState("");
  const [filtros, setFiltros] = useState<FiltrosProveedores>({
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

  const consulta = useProveedores(filtros);
  const hayFiltros = filtros.busqueda.trim() !== "" || filtros.estado !== "";

  let resultados;
  if (consulta.isPending) {
    resultados = <Cargando texto="Buscando proveedores…" />;
  } else if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    resultados = (
      <EstadoError
        mensajes={error.mensajes}
        alReintentar={error.status === 403 ? undefined : () => void consulta.refetch()}
      />
    );
  } else if (consulta.data.items.length === 0) {
    resultados = hayFiltros ? (
      <EstadoVacio
        titulo="No se encontraron proveedores registrados bajo ese nombre"
        texto="Revisá lo que escribiste o cambiá el filtro de estado."
      />
    ) : (
      <EstadoVacio
        titulo="Todavía no hay proveedores"
        texto="Registrá el primer proveedor para poder asignarlo a los insumos."
        accion={<BotonNuevoProveedor />}
      />
    );
  } else {
    const { items, total, pagina, limite } = consulta.data;
    resultados = (
      <div className="flex flex-col gap-4" aria-busy={consulta.isFetching}>
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Proveedores encontrados</caption>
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
                  Estado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((proveedor) => (
                <tr key={proveedor.id} className="hover:bg-secondary">
                  <td className="px-4 py-3">
                    <Link
                      href={`/panel/proveedores/${proveedor.id}`}
                      className="font-semibold text-terracotta-text hover:underline"
                    >
                      {proveedor.nombre}
                    </Link>
                    {proveedor.contacto && <span className="block text-ink-soft">{proveedor.contacto}</span>}
                  </td>
                  <td className="px-4 py-3">{comoTexto(proveedor.telefono)}</td>
                  <td className="px-4 py-3">{proveedor.email}</td>
                  <td className="px-4 py-3">
                    <Insignia tono={proveedor.activo ? "ok" : "apagado"}>
                      {proveedor.activo ? "Activo" : "Dado de baja"}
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
          alCambiar={(nueva) => setFiltros({ ...filtros, pagina: nueva })}
        />
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-serif text-3xl">Proveedores</h1>
          <p className="text-ink-soft">Las empresas que le venden insumos al negocio.</p>
        </div>
        <BotonNuevoProveedor />
      </header>
      <div className="grid gap-4 md:grid-cols-[1fr_14rem]">
        <CampoTexto
          etiqueta="Buscar por nombre o razón social"
          type="search"
          value={escrito}
          onChange={(evento) => setEscrito(evento.target.value)}
          placeholder="Por ejemplo: Molino"
        />
        <CampoSeleccion
          etiqueta="Estado"
          value={filtros.estado}
          onChange={(evento) =>
            setFiltros({
              ...filtros,
              estado: evento.target.value as "" | EstadoRegistro,
              pagina: 1,
            })
          }
        >
          <option value="">Todos</option>
          <option value="Activo">Activos</option>
          <option value="Inactivo">Dados de baja</option>
        </CampoSeleccion>
      </div>
      {resultados}
    </section>
  );
}
