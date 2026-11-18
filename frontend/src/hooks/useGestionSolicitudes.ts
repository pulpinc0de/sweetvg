"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useConEspera } from "@/hooks/useConEspera";
import { api } from "@/lib/api";
import type {
  DatosDeConfirmacion,
  DatosDeEstimacionNegocio,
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

/**
 * El precio con la estimación que se está cargando. Lo calcula el servidor: mientras la
 * estimación está incompleta responde con un error y simplemente todavía no hay presupuesto.
 */
export function usePresupuesto(id: string, datos: DatosDeEstimacionNegocio, habilitado: boolean) {
  const consultado = useConEspera(datos);
  const consulta = useQuery({
    queryKey: ["gestion-solicitudes", "presupuesto", id, consultado] as const,
    queryFn: ({ signal }) =>
      api<Presupuesto>(`gestion-solicitudes/${id}/presupuesto`, {
        metodo: "POST",
        cuerpo: consultado,
        signal,
      }),
    enabled: habilitado,
    retry: false,
    staleTime: 30_000,
  });
  // Mientras se siguen cambiando datos, lo último calculado ya no corresponde.
  const vigente = consultado === datos;
  return {
    presupuesto: vigente && consulta.isSuccess ? consulta.data : undefined,
    /** Un aviso del servidor que no es de un campo (por ejemplo, falta cargar el valor de la hora). */
    avisos: vigente && consulta.isError ? consulta.error : null,
    calculando: !vigente || consulta.isFetching,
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
