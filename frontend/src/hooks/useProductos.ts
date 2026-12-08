"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, subirArchivo } from "@/lib/api";
import type { Pagina } from "@/types/empleados";
import type {
  CostosCalculados,
  DatosActualizacionDePrecios,
  DefinicionProducto,
  FiltrosProductos,
  OpcionesDeProducto,
  ProductoFicha,
  ProductoGuardado,
  ProductoResumen,
  VistaPreviaDePrecios,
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

/** Desactivar, reactivar y las imágenes devuelven la ficha actualizada. */
function useAlCambiarFicha() {
  const clienteDeConsultas = useQueryClient();
  return (ficha: ProductoFicha) => {
    void clienteDeConsultas.invalidateQueries({ queryKey: claves.todos });
    clienteDeConsultas.setQueryData(claves.ficha(ficha.id), ficha);
  };
}

export function useDesactivarProducto(id: string) {
  const alCambiar = useAlCambiarFicha();
  return useMutation({
    mutationFn: () =>
      api<ProductoFicha>(`productos/${id}/desactivar`, { metodo: "POST", cuerpo: { confirmar: true } }),
    onSuccess: alCambiar,
  });
}

export function useReactivarProducto(id: string) {
  const alCambiar = useAlCambiarFicha();
  return useMutation({
    mutationFn: () => api<ProductoFicha>(`productos/${id}/reactivar`, { metodo: "POST", cuerpo: {} }),
    onSuccess: alCambiar,
  });
}

export function useAgregarImagen(id: string) {
  const alCambiar = useAlCambiarFicha();
  return useMutation({
    mutationFn: (archivo: File) => subirArchivo<ProductoFicha>(`productos/${id}/imagenes`, "imagen", archivo),
    onSuccess: alCambiar,
  });
}

export function useQuitarImagen(id: string) {
  const alCambiar = useAlCambiarFicha();
  return useMutation({
    mutationFn: (ruta: string) =>
      api<ProductoFicha>(`productos/${id}/imagenes/quitar`, { metodo: "POST", cuerpo: { ruta } }),
    onSuccess: alCambiar,
  });
}

export function useVistaPreviaDePrecios() {
  return useMutation({
    mutationFn: (datos: DatosActualizacionDePrecios) =>
      api<VistaPreviaDePrecios>("productos/actualizacion-precios/vista-previa", {
        metodo: "POST",
        cuerpo: datos,
      }),
  });
}

export function useActualizarPrecios() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosActualizacionDePrecios) =>
      api<VistaPreviaDePrecios>("productos/actualizacion-precios", { metodo: "POST", cuerpo: datos }),
    onSuccess: () => void clienteDeConsultas.invalidateQueries({ queryKey: claves.todos }),
  });
}
