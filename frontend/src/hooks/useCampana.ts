"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  ConfiguracionCampana,
  ConfiguracionGuardada,
  DatosCampana,
  Destinatarios,
  ResultadoEjecucion,
  TipoMensajeCampana,
  VistaPreviaCorreo,
} from "@/types/campana";

const CLAVE_CAMPANA = ["campana-reactivacion"] as const;

export function useCampana() {
  return useQuery({
    queryKey: CLAVE_CAMPANA,
    queryFn: ({ signal }) => api<ConfiguracionCampana>("campana-reactivacion", { signal }),
  });
}

export function useGuardarCampana() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosCampana) =>
      api<ConfiguracionGuardada>("campana-reactivacion", { metodo: "PATCH", cuerpo: datos }),
    onSuccess: (configuracion) => clienteDeConsultas.setQueryData(CLAVE_CAMPANA, configuracion),
  });
}

export function useVistaPreviaCampana() {
  return useMutation({
    mutationFn: (datos: { tipo: TipoMensajeCampana; plantilla: string }) =>
      api<VistaPreviaCorreo>("campana-reactivacion/vista-previa", { metodo: "POST", cuerpo: datos }),
  });
}

/** A cuántos clientes se les escribiría ahora: se pide al abrir la confirmación. */
export function useDestinatariosCampana(habilitado: boolean) {
  return useQuery({
    queryKey: [...CLAVE_CAMPANA, "destinatarios"],
    queryFn: ({ signal }) => api<Destinatarios>("campana-reactivacion/destinatarios", { signal }),
    enabled: habilitado,
    staleTime: 0,
  });
}

export function useEjecutarCampana() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: () => api<ResultadoEjecucion>("campana-reactivacion/ejecutar", { metodo: "POST" }),
    onSuccess: () => {
      void clienteDeConsultas.invalidateQueries({ queryKey: CLAVE_CAMPANA });
      void clienteDeConsultas.invalidateQueries({ queryKey: ["reportes"] });
    },
  });
}
