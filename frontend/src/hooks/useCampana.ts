"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  ConfiguracionCampana,
  ConfiguracionGuardada,
  DatosCampana,
  Destinatarios,
  ResultadoEjecucion,
  SegmentoCampana,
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

/** Acepta la recomendación del reporte: ese porcentaje pasa a ser el principal del grupo. */
export function useUsarPorcentajeRecomendado() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (datos: { segmento: SegmentoCampana; porcentaje: number }) =>
      api<ConfiguracionCampana>("campana-reactivacion/usar-recomendado", { metodo: "POST", cuerpo: datos }),
    onSuccess: (configuracion) => {
      clienteDeConsultas.setQueryData(CLAVE_CAMPANA, configuracion);
      void clienteDeConsultas.invalidateQueries({ queryKey: ["reportes"] });
    },
  });
}
