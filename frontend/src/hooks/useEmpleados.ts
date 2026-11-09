"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  CambiosDeEmpleado,
  DatosNuevoEmpleado,
  EmpleadoFicha,
  EmpleadoResumen,
  FiltrosEmpleados,
  Pagina,
} from "@/types/empleados";

export const LIMITE_POR_PAGINA = 15;

const claves = {
  listado: (filtros: FiltrosEmpleados) => ["empleados", "listado", filtros] as const,
  todosLosListados: ["empleados", "listado"] as const,
  ficha: (id: string) => ["empleados", "ficha", id] as const,
};

function armarConsulta(filtros: FiltrosEmpleados): string {
  const parametros = new URLSearchParams({
    pagina: String(filtros.pagina),
    limite: String(LIMITE_POR_PAGINA),
  });
  if (filtros.busqueda.trim()) parametros.set("busqueda", filtros.busqueda.trim());
  if (filtros.estado) parametros.set("estado", filtros.estado);
  return parametros.toString();
}

export function useEmpleados(filtros: FiltrosEmpleados) {
  return useQuery({
    queryKey: claves.listado(filtros),
    queryFn: ({ signal }) =>
      api<Pagina<EmpleadoResumen>>(`empleados?${armarConsulta(filtros)}`, { signal }),
    // Al cambiar de página o de filtro se sigue viendo lo anterior hasta que llega lo nuevo.
    placeholderData: keepPreviousData,
  });
}

export function useEmpleado(id: string) {
  return useQuery({
    queryKey: claves.ficha(id),
    queryFn: ({ signal }) => api<EmpleadoFicha>(`empleados/${id}`, { signal }),
  });
}

/** Después de cualquier cambio se actualiza la ficha con lo que respondió el servidor y se recargan los listados. */
function useAlGuardar() {
  const clienteDeConsultas = useQueryClient();
  return (ficha: EmpleadoFicha) => {
    clienteDeConsultas.setQueryData(claves.ficha(ficha.id), ficha);
    void clienteDeConsultas.invalidateQueries({ queryKey: claves.todosLosListados });
  };
}

export function useCrearEmpleado() {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (datos: DatosNuevoEmpleado) =>
      api<EmpleadoFicha>("empleados", { metodo: "POST", cuerpo: datos }),
    onSuccess: alGuardar,
  });
}

export function useModificarEmpleado(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (cambios: CambiosDeEmpleado) =>
      api<EmpleadoFicha>(`empleados/${id}`, { metodo: "PATCH", cuerpo: cambios }),
    onSuccess: alGuardar,
  });
}

export function useDesactivarEmpleado(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: () =>
      api<EmpleadoFicha>(`empleados/${id}/desactivar`, {
        metodo: "POST",
        cuerpo: { confirmar: true },
      }),
    onSuccess: alGuardar,
  });
}

export function useReactivarEmpleado(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: () => api<EmpleadoFicha>(`empleados/${id}/reactivar`, { metodo: "POST", cuerpo: {} }),
    onSuccess: alGuardar,
  });
}
