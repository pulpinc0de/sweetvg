"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  DetalleDeAccion,
  FiltrosAuditoria,
  ListadoAuditoria,
  OpcionesAuditoria,
} from "@/types/auditoria";

function armarConsulta(filtros: FiltrosAuditoria): string {
  const parametros = new URLSearchParams();
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== "" && valor !== undefined) parametros.set(clave, String(valor));
  }
  return parametros.toString();
}

export function useAuditoria(filtros: FiltrosAuditoria) {
  return useQuery({
    queryKey: ["auditoria", filtros],
    queryFn: ({ signal }) => api<ListadoAuditoria>(`auditoria?${armarConsulta(filtros)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useOpcionesAuditoria() {
  return useQuery({
    queryKey: ["auditoria", "opciones"],
    queryFn: ({ signal }) => api<OpcionesAuditoria>("auditoria/opciones", { signal }),
  });
}

export function useDetalleAuditoria(id: string | null) {
  return useQuery({
    queryKey: ["auditoria", "detalle", id],
    queryFn: ({ signal }) => api<DetalleDeAccion>(`auditoria/${id}`, { signal }),
    enabled: id !== null,
  });
}
