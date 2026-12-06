"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ENLACE_PRINCIPAL } from "@/components/proveedores/ListadoProveedores";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { Paginador } from "@/components/ui/Paginador";
import { LIMITE_POR_PAGINA, useOpcionesDeProducto, useProductos } from "@/hooks/useProductos";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type { FiltrosProductos } from "@/types/productos";
import { DialogoCategoria } from "./DialogoCategoria";

const ESPERA_AL_ESCRIBIR_MS = 300;

/** Buscar Producto en Catálogo: por nombre o categoría, con su precio y su estado. */
export function ListadoProductos() {
  // Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos.
  const esAdministrador = useSesion().data?.rol === "Administrador";
  const [escrito, setEscrito] = useState("");
  const [filtros, setFiltros] = useState<FiltrosProductos>({
    busqueda: "",
    categoriaId: "",
    estado: "Activo",
    pagina: 1,
  });
  const consulta = useProductos(filtros);
  // Las categorías salen de las opciones del formulario, que son solo del Administrador.
  const opciones = useOpcionesDeProducto();
  const [creandoCategoria, setCreandoCategoria] = useState(false);
  const [categoriaCreada, setCategoriaCreada] = useState<string | null>(null);

  useEffect(() => {
    const espera = setTimeout(() => {
      setFiltros((actuales) =>
        actuales.busqueda === escrito ? actuales : { ...actuales, busqueda: escrito, pagina: 1 },
      );
    }, ESPERA_AL_ESCRIBIR_MS);
    return () => clearTimeout(espera);
  }, [escrito]);

  let resultados;
  if (consulta.isPending) {
    resultados = <Cargando texto="Buscando productos…" />;
  } else if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    resultados = <EstadoError mensajes={error.mensajes} alReintentar={() => void consulta.refetch()} />;
  } else if (consulta.data.items.length === 0) {
    resultados = (
      <EstadoVacio
        titulo="No se encontraron productos bajo los parámetros ingresados"
        texto="Revisá lo que escribiste o cambiá los filtros."
      />
    );
  } else {
    const { items, total, pagina, limite } = consulta.data;
    resultados = (
      <div className="flex flex-col gap-4" aria-busy={consulta.isFetching}>
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Productos encontrados</caption>
            <thead className="bg-muted text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Producto
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Categoría
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Precio de venta
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((producto) => (
                <tr key={producto.id} className="hover:bg-secondary">
                  <td className="px-4 py-3">
                    {esAdministrador ? (
                      <Link
                        href={`/panel/productos/${producto.id}`}
                        className="font-semibold text-terracotta-text hover:underline"
                      >
                        {producto.nombre}
                      </Link>
                    ) : (
                      <span className="font-semibold">{producto.nombre}</span>
                    )}
                    <span className="block text-ink-soft">
                      {[producto.vendeEnVidriera && "Vidriera", producto.vendeEnMesaDulce && "Mesa dulce"]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </td>
                  <td className="px-4 py-3">{producto.categoria.nombre}</td>
                  <td className="px-4 py-3">
                    {producto.presentaciones
                      .map((p) => `${p.nombre}: ${formatearPrecio(p.precioVenta)}`)
                      .join(" · ")}
                  </td>
                  <td className="px-4 py-3">
                    <Insignia tono={producto.activo ? "ok" : "apagado"}>
                      {producto.activo ? "Activo" : "Inactivo"}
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
          <h1 className="font-serif text-3xl">Productos</h1>
          <p className="text-ink-soft">
            El catálogo de la vidriera y de la mesa dulce, con sus recetas y costos.
          </p>
        </div>
        {esAdministrador && (
          <div className="flex flex-wrap gap-3">
            <Link
              href="/panel/productos/categorias"
              className="inline-flex min-h-11 items-center justify-center rounded-4xl border border-input px-5 py-2 text-sm font-semibold hover:bg-secondary"
            >
              Categorías
            </Link>
            <Boton
              variante="secundario"
              onClick={() => {
                setCategoriaCreada(null);
                setCreandoCategoria(true);
              }}
            >
              Nueva categoría
            </Boton>
            <Link
              href="/panel/productos/actualizar-precios"
              className="inline-flex min-h-11 items-center justify-center rounded-4xl border border-input px-5 py-2 text-sm font-semibold hover:bg-secondary"
            >
              Actualizar precios
            </Link>
            <Link href="/panel/productos/nuevo" className={ENLACE_PRINCIPAL}>
              Nuevo producto
            </Link>
          </div>
        )}
      </header>
      {categoriaCreada && (
        <Alerta tono="exito">
          Se creó la categoría «{categoriaCreada}». Ya podés elegirla al registrar un producto.
        </Alerta>
      )}
      {esAdministrador && (
        <DialogoCategoria
          abierto={creandoCategoria}
          alCerrar={() => setCreandoCategoria(false)}
          alGuardar={(categoria) => setCategoriaCreada(categoria.nombre)}
        />
      )}
      <div className="grid gap-4 md:grid-cols-[1fr_14rem_12rem]">
        <CampoTexto
          etiqueta="Buscar por nombre"
          type="search"
          value={escrito}
          onChange={(evento) => setEscrito(evento.target.value)}
        />
        <CampoSeleccion
          etiqueta="Categoría"
          value={filtros.categoriaId}
          disabled={!opciones.data}
          onChange={(evento) => setFiltros({ ...filtros, categoriaId: evento.target.value, pagina: 1 })}
        >
          <option value="">Todas</option>
          {(opciones.data?.categorias ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta="Estado"
          value={filtros.estado}
          onChange={(evento) =>
            setFiltros({ ...filtros, estado: evento.target.value as FiltrosProductos["estado"], pagina: 1 })
          }
        >
          <option value="Activo">Activos</option>
          <option value="Inactivo">Inactivos</option>
          <option value="">Todos</option>
        </CampoSeleccion>
      </div>
      {resultados}
    </section>
  );
}
