"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ENLACE_PRINCIPAL } from "@/components/proveedores/ListadoProveedores";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { Paginador } from "@/components/ui/Paginador";
import { LIMITE_POR_PAGINA, useInsumos } from "@/hooks/useInsumos";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import type { EstadoRegistro, FiltrosInsumos } from "@/types/inventario";
import { formatearCantidad } from "./cantidades";

const ESPERA_AL_ESCRIBIR_MS = 300;

function BotonNuevoInsumo() {
  // Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos.
  const esAdministrador = useSesion().data?.rol === "Administrador";
  if (!esAdministrador) return null;
  return (
    <Link href="/panel/insumos/nuevo" className={ENLACE_PRINCIPAL}>
      Nuevo insumo
    </Link>
  );
}

/** La pantalla de insumos del depósito: búsqueda por nombre o proveedor, filtro por estado y paginación. */
export function ListadoInsumos() {
  // Desde el aviso del inicio se llega con el filtro de bajo stock ya puesto.
  const bajoStockInicial = useSearchParams().get("bajoStock") === "1";
  const [escrito, setEscrito] = useState("");
  const [filtros, setFiltros] = useState<FiltrosInsumos>({
    busqueda: "",
    estado: "Activo",
    bajoStock: bajoStockInicial,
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

  const consulta = useInsumos(filtros);
  const hayBusqueda = filtros.busqueda.trim() !== "";

  let resultados;
  if (consulta.isPending) {
    resultados = <Cargando texto="Buscando insumos…" />;
  } else if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    resultados = (
      <EstadoError
        mensajes={error.mensajes}
        alReintentar={error.status === 403 ? undefined : () => void consulta.refetch()}
      />
    );
  } else if (consulta.data.items.length === 0) {
    resultados = hayBusqueda ? (
      <EstadoVacio
        titulo="No se encontraron insumos en depósito que coincidan con la búsqueda"
        texto="Revisá lo que escribiste o cambiá el filtro de estado."
      />
    ) : (
      <EstadoVacio
        titulo="No hay insumos para mostrar"
        texto="Registrá los ingredientes y materiales de empaque que usa el negocio."
        accion={<BotonNuevoInsumo />}
      />
    );
  } else {
    const { items, total, pagina, limite } = consulta.data;
    resultados = (
      <div className="flex flex-col gap-4" aria-busy={consulta.isFetching}>
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Insumos encontrados</caption>
            <thead className="bg-muted text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Insumo
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Stock actual
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Stock mínimo
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Proveedores
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((insumo) => (
                <tr key={insumo.id} className="hover:bg-secondary">
                  <td className="px-4 py-3">
                    <Link
                      href={`/panel/insumos/${insumo.id}`}
                      className="font-semibold text-terracotta-text hover:underline"
                    >
                      {insumo.nombre}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex flex-wrap items-center gap-2">
                      {formatearCantidad(insumo.stockActual, insumo.unidad.sigla)}
                      {insumo.semaforo === "Rojo" && <Insignia tono="peligro">Bajo el mínimo</Insignia>}
                      {insumo.semaforo === "Amarillo" && <Insignia tono="aviso">Cerca del mínimo</Insignia>}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {formatearCantidad(insumo.stockMinimo, insumo.unidad.sigla, "Sin umbral")}
                  </td>
                  <td className="px-4 py-3">
                    {insumo.proveedores.length > 0 ? insumo.proveedores.map((p) => p.nombre).join(", ") : "Sin asignar"}
                  </td>
                  <td className="px-4 py-3">
                    <Insignia tono={insumo.activo ? "ok" : "apagado"}>
                      {insumo.activo ? "Activo" : "Dado de baja"}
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
          <h1 className="font-serif text-3xl">Insumos</h1>
          <p className="text-ink-soft">Los ingredientes y materiales de empaque del depósito.</p>
        </div>
        <BotonNuevoInsumo />
      </header>
      <div className="grid gap-4 md:grid-cols-[1fr_12rem_12rem]">
        <CampoTexto
          etiqueta="Buscar por insumo o proveedor"
          type="search"
          value={escrito}
          onChange={(evento) => setEscrito(evento.target.value)}
          placeholder="Por ejemplo: harina"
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
          <option value="Activo">Activos</option>
          <option value="Inactivo">Dados de baja</option>
          <option value="">Todos</option>
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta="Stock"
          value={filtros.bajoStock ? "bajo" : ""}
          onChange={(evento) =>
            setFiltros({ ...filtros, bajoStock: evento.target.value === "bajo", pagina: 1 })
          }
        >
          <option value="">Todos</option>
          <option value="bajo">Bajo el mínimo</option>
        </CampoSeleccion>
      </div>
      {resultados}
    </section>
  );
}
