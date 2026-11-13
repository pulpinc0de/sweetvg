"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Pagina } from "@/types/empleados";
import type {
  CostosCalculados,
  DefinicionProducto,
  FiltrosProductos,
  OpcionesDeProducto,
  ProductoFicha,
  ProductoGuardado,
  ProductoResumen,
} from "@/types/productos";

export const LIMITE_POR_PAGINA = 15;

const claves = {
  listado: (filtros: FiltrosProductos) => ["productos", "listado", filtros] as const,
  todos: ["productos"] as const,
  ficha: (id: string) => ["productos", "ficha", id] as const,
  opciones: ["productos", "opciones"] as const,
};

export function useProductos(filtros: FiltrosProductos) {
  const parametros = new URLSearchParams({
    pagina: String(filtros.pagina),
    limite: String(LIMITE_POR_PAGINA),
  });
  if (filtros.busqueda.trim()) parametros.set("busqueda", filtros.busqueda.trim());
  if (filtros.categoriaId) parametros.set("categoriaId", filtros.categoriaId);
  if (filtros.estado) parametros.set("estado", filtros.estado);
  return useQuery({
    queryKey: claves.listado(filtros),
    queryFn: ({ signal }) => api<Pagina<ProductoResumen>>(`productos?${parametros.toString()}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useProducto(id: string) {
  return useQuery({
    queryKey: claves.ficha(id),
    queryFn: ({ signal }) => api<ProductoFicha>(`productos/${id}`, { signal }),
  });
}

export function useOpcionesDeProducto() {
  return useQuery({
    queryKey: claves.opciones,
    queryFn: ({ signal }) => api<OpcionesDeProducto>("productos/opciones", { signal }),
  });
}

/** El cálculo de costos en vivo: no guarda nada. */
export function useCalcularCostos() {
  return useMutation({
    mutationFn: (definicion: DefinicionProducto) =>
      api<CostosCalculados>("productos/calcular", { metodo: "POST", cuerpo: definicion }),
  });
}

function useAlGuardar() {
  const clienteDeConsultas = useQueryClient();
  return (ficha: ProductoGuardado) => {
    void clienteDeConsultas.invalidateQueries({ queryKey: claves.todos });
    clienteDeConsultas.setQueryData(claves.ficha(ficha.id), ficha);
  };
}

export function useRegistrarProducto() {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (definicion: DefinicionProducto) =>
      api<ProductoGuardado>("productos", { metodo: "POST", cuerpo: definicion }),
    onSuccess: alGuardar,
  });
}

export function useModificarProducto(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (definicion: DefinicionProducto) =>
      api<ProductoGuardado>(`productos/${id}`, { metodo: "PATCH", cuerpo: definicion }),
    onSuccess: alGuardar,
  });
}

export interface PrecioDeCubierta {
  cubierta: string;
  etiqueta: string;
  precioPorKilo: number | null;
}

/** Precio por kilo de las cubiertas de la torta personalizada. */
export function usePreciosDeCubiertas() {
  return useQuery({
    queryKey: ["productos", "cubiertas"],
    queryFn: ({ signal }) => api<PrecioDeCubierta[]>("productos/cubiertas", { signal }),
  });
}

export function useCambiarPrecioDeCubierta() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: ({ cubierta, precioPorKilo }: { cubierta: string; precioPorKilo: number }) =>
      api<PrecioDeCubierta[]>(`productos/cubiertas/${cubierta}`, {
        metodo: "PATCH",
        cuerpo: { precioPorKilo },
      }),
    onSuccess: (precios) => clienteDeConsultas.setQueryData(["productos", "cubiertas"], precios),
  });
}
