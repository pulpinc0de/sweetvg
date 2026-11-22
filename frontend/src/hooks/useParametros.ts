"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { CambiosDeParametros, Parametro } from "@/types/parametros";

const CLAVE_PARAMETROS = ["parametros"] as const;

/** Todos los parámetros del sistema con su valor actual y su rango permitido. */
export function useParametros() {
  return useQuery({
    queryKey: CLAVE_PARAMETROS,
    queryFn: ({ signal }) => api<Parametro[]>("configuracion", { signal }),
  });
}

/** Guarda los parámetros que cambiaron; el servidor responde con todos como quedaron. */
export function useGuardarParametros() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (cambios: CambiosDeParametros) =>
      api<Parametro[]>("configuracion", { metodo: "PATCH", cuerpo: cambios }),
    onSuccess: (parametros) => clienteDeConsultas.setQueryData(CLAVE_PARAMETROS, parametros),
  });
}

const CLAVE_COTIZACION = ["parametros", "cotizacion-automatica"] as const;

interface EstadoCotizacionAutomatica {
  activa: boolean;
  /** Si al cerrar una cotización se les encarga solo a los proveedores que ganaron. */
  encargoAutomatico: boolean;
}

/** Lo que se cambia: uno de los dos interruptores, o los dos. */
export interface CambiosCotizacionAutomatica {
  activa?: boolean;
  encargoAutomatico?: boolean;
}

/** Si el sistema pide cotización solo a los proveedores cuando un insumo baja de su mínimo (MI-02). */
export function useCotizacionAutomatica() {
  return useQuery({
    queryKey: CLAVE_COTIZACION,
    queryFn: ({ signal }) => api<EstadoCotizacionAutomatica>("configuracion/cotizacion-automatica", { signal }),
  });
}

export function useCambiarCotizacionAutomatica() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (cambios: CambiosCotizacionAutomatica) =>
      api<EstadoCotizacionAutomatica>("configuracion/cotizacion-automatica", {
        metodo: "PATCH",
        cuerpo: cambios,
      }),
    onSuccess: (estado) => clienteDeConsultas.setQueryData(CLAVE_COTIZACION, estado),
  });
}
