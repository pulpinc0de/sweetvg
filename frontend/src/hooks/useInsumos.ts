"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Pagina } from "@/types/empleados";
import type {
  DatosInsumo,
  FiltrosInsumos,
  DatosEntradaLote,
  DatosMovimiento,
  ExistenciaInsumo,
  ExistenciaProducto,
  FiltrosLotesPorVencer,
  InsumoFicha,
  InsumoReactivado,
  InventarioActualizado,
  LotePorVencer,
  ResumenStockBajo,
  ResumenVencimientos,
  InsumoResumen,
  UnidadMedida,
  Umbrales,
} from "@/types/inventario";

export const LIMITE_POR_PAGINA = 15;

const claves = {
  listado: (filtros: FiltrosInsumos) => ["insumos", "listado", filtros] as const,
  todos: ["insumos"] as const,
  ficha: (id: string) => ["insumos", "ficha", id] as const,
  unidades: ["unidades-medida"] as const,
};

function armarConsulta(filtros: FiltrosInsumos): string {
  const parametros = new URLSearchParams({
    pagina: String(filtros.pagina),
    limite: String(LIMITE_POR_PAGINA),
  });
  if (filtros.busqueda.trim()) parametros.set("busqueda", filtros.busqueda.trim());
  if (filtros.estado) parametros.set("estado", filtros.estado);
  if (filtros.bajoStock) parametros.set("bajoStock", "true");
  return parametros.toString();
}

export function useInsumos(filtros: FiltrosInsumos) {
  return useQuery({
    queryKey: claves.listado(filtros),
    queryFn: ({ signal }) =>
      api<Pagina<InsumoResumen>>(`insumos?${armarConsulta(filtros)}`, {
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

export function useInsumo(id: string) {
  return useQuery({
    queryKey: claves.ficha(id),
    queryFn: ({ signal }) => api<InsumoFicha>(`insumos/${id}`, { signal }),
  });
}

export function useUnidadesDeMedida() {
  return useQuery({
    queryKey: claves.unidades,
    queryFn: ({ signal }) => api<UnidadMedida[]>("insumos/unidades-medida", { signal }),
    // Las unidades casi nunca cambian.
    staleTime: Infinity,
  });
}

/**
 * Después de cualquier cambio se actualiza la ficha y se recargan los listados de insumos y de
 * proveedores (la ficha de un proveedor muestra los insumos que tiene como principal).
 */
function useAlGuardar() {
  const clienteDeConsultas = useQueryClient();
  return (ficha: InsumoFicha) => {
    void clienteDeConsultas.invalidateQueries({ queryKey: claves.todos });
    void clienteDeConsultas.invalidateQueries({ queryKey: ["proveedores"] });
    clienteDeConsultas.setQueryData(claves.ficha(ficha.id), ficha);
  };
}

export function useRegistrarInsumo() {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (datos: DatosInsumo) => api<InsumoFicha>("insumos", { metodo: "POST", cuerpo: datos }),
    onSuccess: alGuardar,
  });
}

export function useModificarInsumo(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (datos: DatosInsumo) => api<InsumoFicha>(`insumos/${id}`, { metodo: "PATCH", cuerpo: datos }),
    onSuccess: alGuardar,
  });
}

export function useConfigurarUmbrales(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (umbrales: Umbrales) =>
      api<InventarioActualizado>(`insumos/${id}/umbrales`, {
        metodo: "PATCH",
        cuerpo: umbrales,
      }),
    onSuccess: alGuardar,
  });
}

export function useDarDeBajaInsumo(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: () =>
      api<InsumoFicha>(`insumos/${id}/dar-de-baja`, {
        metodo: "POST",
        cuerpo: { confirmar: true },
      }),
    onSuccess: alGuardar,
  });
}

export function useReactivarInsumo(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: () => api<InsumoReactivado>(`insumos/${id}/reactivar`, { metodo: "POST", cuerpo: {} }),
    onSuccess: alGuardar,
  });
}

export function useRegistrarEntradaLote(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (datos: DatosEntradaLote) =>
      api<InventarioActualizado>(`insumos/${id}/lotes`, { metodo: "POST", cuerpo: datos }),
    onSuccess: alGuardar,
  });
}

export function useRegistrarMovimiento(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (datos: DatosMovimiento) =>
      api<InventarioActualizado>(`insumos/${id}/movimientos`, { metodo: "POST", cuerpo: datos }),
    onSuccess: alGuardar,
  });
}

export function useLotesPorVencer(filtros: FiltrosLotesPorVencer) {
  const parametros = new URLSearchParams();
  if (filtros.insumoId) parametros.set("insumoId", filtros.insumoId);
  if (filtros.proveedorId) parametros.set("proveedorId", filtros.proveedorId);
  if (filtros.estado) parametros.set("estado", filtros.estado);
  return useQuery({
    queryKey: ["insumos", "por-vencer", filtros],
    queryFn: ({ signal }) =>
      api<LotePorVencer[]>(`insumos/lotes/por-vencer?${parametros.toString()}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** Para el aviso del inicio del panel. */
export function useResumenVencimientos() {
  return useQuery({
    queryKey: ["insumos", "resumen-vencimientos"],
    queryFn: ({ signal }) => api<ResumenVencimientos>("insumos/lotes/resumen-vencimientos", { signal }),
  });
}

/** Todos los insumos activos (para elegir uno en un filtro). */
export function useInsumosActivos() {
  return useQuery({
    queryKey: ["insumos", "activos"],
    queryFn: async ({ signal }) =>
      (await api<Pagina<InsumoResumen>>("insumos?estado=Activo&limite=100", { signal })).items,
  });
}

export function useExistenciasInsumos(busqueda: string, semaforo: string) {
  const parametros = new URLSearchParams();
  if (busqueda.trim()) parametros.set("busqueda", busqueda.trim());
  if (semaforo) parametros.set("semaforo", semaforo);
  return useQuery({
    queryKey: ["insumos", "existencias", busqueda, semaforo],
    queryFn: ({ signal }) =>
      api<ExistenciaInsumo[]>(`insumos/existencias?${parametros.toString()}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useExistenciasVidriera(busqueda: string, semaforo: string) {
  const parametros = new URLSearchParams();
  if (busqueda.trim()) parametros.set("busqueda", busqueda.trim());
  if (semaforo) parametros.set("semaforo", semaforo);
  return useQuery({
    queryKey: ["stock-vidriera", "existencias", busqueda, semaforo],
    queryFn: ({ signal }) =>
      api<ExistenciaProducto[]>(`stock-vidriera/existencias?${parametros.toString()}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** Para el aviso del inicio del panel: insumos por debajo de su mínimo. */
export function useResumenStockBajo() {
  return useQuery({
    queryKey: ["insumos", "resumen-stock-bajo"],
    queryFn: ({ signal }) => api<ResumenStockBajo>("insumos/resumen-stock-bajo", { signal }),
  });
}
