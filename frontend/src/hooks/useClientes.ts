"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  ClienteFicha,
  ClienteResumen,
  DatosCliente,
  FiltrosClientes,
  MovimientoDeCliente,
} from "@/types/clientes";
import type { Pagina } from "@/types/empleados";

export const LIMITE_POR_PAGINA = 15;

const claves = {
  listado: (filtros: FiltrosClientes) => ["clientes", "listado", filtros] as const,
  todosLosListados: ["clientes", "listado"] as const,
  ficha: (id: string) => ["clientes", "ficha", id] as const,
  historial: (id: string) => ["clientes", "historial", id] as const,
};

function armarConsulta(filtros: FiltrosClientes): string {
  const parametros = new URLSearchParams({
    pagina: String(filtros.pagina),
    limite: String(LIMITE_POR_PAGINA),
  });
  if (filtros.busqueda.trim()) parametros.set("busqueda", filtros.busqueda.trim());
  if (filtros.estado) parametros.set("estado", filtros.estado);
  return parametros.toString();
}

export function useClientes(filtros: FiltrosClientes, habilitada = true) {
  return useQuery({
    queryKey: claves.listado(filtros),
    queryFn: ({ signal }) =>
      api<Pagina<ClienteResumen>>(`clientes?${armarConsulta(filtros)}`, { signal }),
    // Al cambiar de página o de filtro se sigue viendo lo anterior hasta que llega lo nuevo.
    placeholderData: keepPreviousData,
    enabled: habilitada,
  });
}

export function useCliente(id: string | null) {
  return useQuery({
    queryKey: claves.ficha(id ?? ""),
    queryFn: ({ signal }) => api<ClienteFicha>(`clientes/${id}`, { signal }),
    enabled: Boolean(id),
  });
}

export function useHistorialCliente(id: string) {
  return useQuery({
    queryKey: claves.historial(id),
    queryFn: ({ signal }) => api<MovimientoDeCliente[]>(`clientes/${id}/historial`, { signal }),
  });
}

/** Después de cualquier cambio se actualiza la ficha con lo que respondió el servidor y se recargan los listados. */
function useAlGuardar() {
  const clienteDeConsultas = useQueryClient();
  return (ficha: ClienteFicha) => {
    clienteDeConsultas.setQueryData(claves.ficha(ficha.id), ficha);
    void clienteDeConsultas.invalidateQueries({ queryKey: claves.todosLosListados });
  };
}

export function useRegistrarCliente() {
  const alGuardar = useAlGuardar();
  return useMutation({
    /** `confirmarHomonimo`: ya hay un cliente con ese nombre y el operador confirmó que es otra persona. */
    mutationFn: ({ confirmarHomonimo, ...datos }: DatosCliente & { confirmarHomonimo?: boolean }) =>
      api<ClienteFicha>("clientes", {
        metodo: "POST",
        cuerpo: { ...sinVacios(datos), ...(confirmarHomonimo ? { confirmarHomonimo: true } : {}) },
      }),
    onSuccess: alGuardar,
  });
}

/** Los clientes que se llaman igual, para que el operador vea si es la misma persona. */
export function consultarCoincidencias(nombre: string, apellido: string) {
  const consulta = new URLSearchParams({ nombre: nombre.trim(), apellido: apellido.trim() });
  return api<ClienteFicha[]>(`clientes/coincidencias?${consulta.toString()}`);
}

export function useModificarCliente(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: (datos: DatosCliente) =>
      api<ClienteFicha>(`clientes/${id}`, { metodo: "PATCH", cuerpo: datos }),
    onSuccess: alGuardar,
  });
}

export function useDarDeBajaCliente(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: () =>
      api<ClienteFicha>(`clientes/${id}/dar-de-baja`, { metodo: "POST", cuerpo: { confirmar: true } }),
    onSuccess: alGuardar,
  });
}

export function useReactivarCliente(id: string) {
  const alGuardar = useAlGuardar();
  return useMutation({
    mutationFn: () => api<ClienteFicha>(`clientes/${id}/reactivar`, { metodo: "POST", cuerpo: {} }),
    onSuccess: alGuardar,
  });
}

/** En el alta, lo opcional que quedó vacío no se envía. */
function sinVacios(datos: DatosCliente): Partial<DatosCliente> {
  return Object.fromEntries(Object.entries(datos).filter(([, valor]) => valor.trim() !== ""));
}
