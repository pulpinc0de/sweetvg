"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Pagina } from "@/types/empleados";
import type {
  DatosProveedor,
  FiltrosProveedores,
  ProveedorFicha,
  ProveedorResumen,
} from "@/types/inventario";

export const LIMITE_POR_PAGINA = 15;
/** Para elegir un proveedor en una lista desplegable alcanza con una sola página grande. */
const LIMITE_PARA_ELEGIR = 100;

const claves = {
  listado: (filtros: FiltrosProveedores) => ["proveedores", "listado", filtros] as const,
  activos: ["proveedores", "activos"] as const,
  todos: ["proveedores"] as const,
  ficha: (id: string) => ["proveedores", "ficha", id] as const,
};

function armarConsulta(filtros: FiltrosProveedores): string {
  const parametros = new URLSearchParams({
    pagina: String(filtros.pagina),
    limite: String(LIMITE_POR_PAGINA),
  });
  if (filtros.busqueda.trim()) parametros.set("busqueda", filtros.busqueda.trim());
  if (filtros.estado) parametros.set("estado", filtros.estado);
  return parametros.toString();
}

export function useProveedores(filtros: FiltrosProveedores) {
  return useQuery({
    queryKey: claves.listado(filtros),
    queryFn: ({ signal }) =>
      api<Pagina<ProveedorResumen>>(`proveedores?${armarConsulta(filtros)}`, {
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

/** Los proveedores activos, por nombre, para elegir uno (por ejemplo, el principal de un insumo). */
export function useProveedoresActivos() {
  return useQuery({
    queryKey: claves.activos,
    queryFn: async ({ signal }) =>
      (
        await api<Pagina<ProveedorResumen>>(`proveedores?estado=Activo&limite=${LIMITE_PARA_ELEGIR}`, {
          signal,
        })
      ).items,
  });
}

export function useProveedor(id: string) {
  return useQuery({
    queryKey: claves.ficha(id),
    queryFn: ({ signal }) => api<ProveedorFicha>(`proveedores/${id}`, { signal }),
  });
}

/** Después de cualquier cambio se actualiza la ficha con lo que respondió el servidor y se recargan los listados. */
function useAlGuardar() {
  const clienteDeConsultas = useQueryClient();
  return (ficha: ProveedorFicha) => {
    void clienteDeConsultas.invalidateQueries({ queryKey: claves.todos });
    clienteDeConsultas.setQueryData(claves.ficha(ficha.id), ficha);
  };
}

export function useRegistrarProveedor() {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (datos: DatosProveedor) =>
      api<ProveedorFicha>("proveedores", {
        metodo: "POST",
        cuerpo: sinVacios(datos),
      }),
    onSuccess: alGuardar,
  });
}

export function useModificarProveedor(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (datos: DatosProveedor) =>
      api<ProveedorFicha>(`proveedores/${id}`, {
        metodo: "PATCH",
        cuerpo: datos,
      }),
    onSuccess: alGuardar,
  });
}

export function useDarDeBajaProveedor(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: () =>
      api<ProveedorFicha>(`proveedores/${id}/dar-de-baja`, {
        metodo: "POST",
        cuerpo: { confirmar: true },
      }),
    onSuccess: alGuardar,
  });
}

export function useReactivarProveedor(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: () => api<ProveedorFicha>(`proveedores/${id}/reactivar`, { metodo: "POST", cuerpo: {} }),
    onSuccess: alGuardar,
  });
}

/** En el alta, lo opcional que quedó vacío no se envía. */
function sinVacios(datos: DatosProveedor): Partial<DatosProveedor> {
  return Object.fromEntries(Object.entries(datos).filter(([, valor]) => valor.trim() !== ""));
}
