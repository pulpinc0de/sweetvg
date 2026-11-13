"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Pagina } from "@/types/empleados";
import type {
  DatosInsumo,
  FiltrosInsumos,
  InsumoFicha,
  InsumoReactivado,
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
      api<InsumoFicha>(`insumos/${id}/umbrales`, {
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
