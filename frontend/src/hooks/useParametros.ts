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
