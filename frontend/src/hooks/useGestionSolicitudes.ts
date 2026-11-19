"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  DatosDeConfirmacion,
  DatosDeRechazo,
  DetalleDeSolicitudNegocio,
  Presupuesto,
  ResumenDePendientes,
  SolicitudConfirmada,
  SolicitudPendiente,
} from "@/types/gestion-solicitudes";

const CLAVE_BANDEJA = ["gestion-solicitudes", "bandeja"] as const;
const claveDetalle = (id: string) => ["gestion-solicitudes", "detalle", id] as const;

const CLAVE_RESUMEN = ["gestion-solicitudes", "resumen"] as const;
/** Cada cuánto se vuelve a preguntar, para que una solicitud nueva aparezca con el panel abierto. */
const UN_MINUTO = 60_000;

/** Cuántas solicitudes esperan respuesta: para el menú y el inicio del panel. */
export function useResumenDeSolicitudes() {
  return useQuery({
    queryKey: CLAVE_RESUMEN,
    queryFn: ({ signal }) => api<ResumenDePendientes>("gestion-solicitudes/resumen", { signal }),
    refetchInterval: UN_MINUTO,
  });
}

/** Las solicitudes que esperan respuesta del negocio, en el orden que decide el servidor. */
export function useBandejaDeSolicitudes() {
  return useQuery({
    queryKey: CLAVE_BANDEJA,
    queryFn: ({ signal }) => api<SolicitudPendiente[]>("gestion-solicitudes", { signal }),
  });
}

/** Una solicitud con todo lo que pidió el cliente y si se puede procesar. */
export function useDetalleDeSolicitud(id: string) {
  return useQuery({
    queryKey: claveDetalle(id),
    queryFn: ({ signal }) =>
      api<DetalleDeSolicitudNegocio>(`gestion-solicitudes/${id}`, { signal }),
  });
}

/** El precio de la solicitud con la tarifa vigente de la cubierta. Lo calcula el servidor. */
export function usePresupuesto(id: string, habilitado: boolean) {
  const consulta = useQuery({
    queryKey: ["gestion-solicitudes", "presupuesto", id] as const,
    queryFn: ({ signal }) => api<Presupuesto>(`gestion-solicitudes/${id}/presupuesto`, { signal }),
    enabled: habilitado,
    retry: false,
    staleTime: 30_000,
  });
  return {
    presupuesto: consulta.isSuccess ? consulta.data : undefined,
    /** Un aviso del servidor (por ejemplo, falta el precio del kilo de la cubierta). */
    avisos: consulta.isError ? consulta.error : null,
    calculando: consulta.isFetching,
  };
}

/** Al procesar una solicitud la bandeja y el detalle quedan viejos. */
function useAlProcesar(id: string) {
  const clienteDeConsultas = useQueryClient();
  return () => {
    void clienteDeConsultas.invalidateQueries({ queryKey: CLAVE_BANDEJA });
    void clienteDeConsultas.invalidateQueries({ queryKey: CLAVE_RESUMEN });
    void clienteDeConsultas.invalidateQueries({ queryKey: claveDetalle(id) });
    void clienteDeConsultas.invalidateQueries({ queryKey: ["gestion-solicitudes", "presupuesto", id] });
  };
}

/** Confirma la solicitud: el servidor crea el pedido, fija el plazo de la seña y avisa al cliente. */
export function useConfirmarSolicitud(id: string) {
  const alProcesar = useAlProcesar(id);
  return useMutation({
    mutationFn: (datos: DatosDeConfirmacion) =>
      api<SolicitudConfirmada>(`gestion-solicitudes/${id}/confirmar`, {
        metodo: "POST",
        cuerpo: datos,
      }),
    onSuccess: alProcesar,
  });
}

export function useRechazarSolicitud(id: string) {
  const alProcesar = useAlProcesar(id);
  return useMutation({
    mutationFn: (datos: DatosDeRechazo) =>
      api<{ correoEnviado: boolean }>(`gestion-solicitudes/${id}/rechazar`, {
        metodo: "POST",
        cuerpo: datos,
      }),
    onSuccess: alProcesar,
  });
}
