"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { CategoriaProducto, DatosCategoria, OpcionesDeProducto } from "@/types/productos";

const RUTA = "productos/categorias";
const CLAVE = ["productos", "categorias"] as const;
const CLAVE_OPCIONES = ["productos", "opciones"] as const;

/** Las categorías del catálogo, con cuántos productos tiene cada una. Solo el Administrador. */
export function useCategorias() {
  return useQuery({
    queryKey: CLAVE,
    queryFn: ({ signal }) => api<CategoriaProducto[]>(RUTA, { signal }),
  });
}

/**
 * Al guardar, la categoría se suma (o se renombra) enseguida en las opciones del formulario de
 * producto, así se puede elegir sin esperar; después se refresca todo lo de productos.
 */
function useAlGuardar() {
  const clienteDeConsultas = useQueryClient();
  return (categoria: CategoriaProducto) => {
    clienteDeConsultas.setQueryData<OpcionesDeProducto>(CLAVE_OPCIONES, (actuales) => {
      if (!actuales) return actuales;
      const otras = actuales.categorias.filter((c) => c.id !== categoria.id);
      const categorias = [...otras, { id: categoria.id, nombre: categoria.nombre }].sort((a, b) =>
        a.nombre.localeCompare(b.nombre, "es"),
      );
      return { ...actuales, categorias };
    });
    void clienteDeConsultas.invalidateQueries({ queryKey: ["productos"] });
  };
}

export function useCrearCategoria() {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (datos: DatosCategoria) => api<CategoriaProducto>(RUTA, { metodo: "POST", cuerpo: datos }),
    onSuccess: alGuardar,
  });
}

export function useModificarCategoria(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (datos: DatosCategoria) =>
      api<CategoriaProducto>(`${RUTA}/${id}`, { metodo: "PATCH", cuerpo: datos }),
    onSuccess: alGuardar,
  });
}
